import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { canReviseEstimate, reviseFaultEstimate, upgradeFault } from "../fault-upgrade";
import type { Fault } from "../types";

const base: Fault = {
  feederId: "F",
  category: "KNOWN",
  reason: "Pole replaced",
  etaMs: 5_000,
  lostMinutes: 10,
  outageStartMs: 1_000,
  loggedAtMs: 1_000,
  resolved: false,
};

describe("reviseFaultEstimate", () => {
  it("changes only the estimate of an open known fault", () => {
    const r = reviseFaultEstimate(base, 9_000);
    expect(r.ok && r.fault).toEqual({ ...base, etaMs: 9_000 });
    expect(base.etaMs).toBe(5_000);
  });

  it("refuses unknown, resolved, past-start and non-finite estimates", () => {
    expect(reviseFaultEstimate({ ...base, category: "UNKNOWN" }, 9_000).ok).toBe(false);
    expect(reviseFaultEstimate({ ...base, resolved: true }, 9_000).ok).toBe(false);
    expect(reviseFaultEstimate(base, 1_000).ok).toBe(false);
    expect(reviseFaultEstimate(base, Number.NaN).ok).toBe(false);
    expect(canReviseEstimate(undefined)).toBe(false);
  });

  it("accepts any estimate after the outage started", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1_001, max: 1_000_000_000 }), (eta) => {
        const r = reviseFaultEstimate(base, eta);
        expect(r.ok && r.fault.etaMs).toBe(eta);
      }),
    );
  });

  it("lets staff set the first estimate once the cause is found", () => {
    const unknown: Fault = { ...base, category: "UNKNOWN" };
    delete (unknown as Partial<Fault>).reason;
    delete (unknown as Partial<Fault>).etaMs;
    const up = upgradeFault(unknown, "Transformer repair", 8_000);
    expect(up.ok && up.fault.category).toBe("KNOWN");
    expect(up.ok && canReviseEstimate(up.fault)).toBe(true);
  });
});
