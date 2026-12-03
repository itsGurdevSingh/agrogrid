import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { isInSupplyTurn, resolveFeederStatus } from "../feeder-status";
import { buildFeederViews, matchesPowerFilter } from "../feeder-view";
import { computeQueueOrder, statusFromSchedule } from "../schedule-engine";
import { SEED_SUBSTATIONS } from "../seed";
import type { Fault, FeederStatus } from "../types";

const SUB = SEED_SUBSTATIONS[0];
const NOW_RANGE = fc.integer({ min: 1_700_000_000_000, max: 1_900_000_000_000 });
const MIN = 60_000;

describe("resolveFeederStatus", () => {
  it("makes any open fault a FAULT, in turn or not", () => {
    fc.assert(
      fc.property(NOW_RANGE, fc.constantFrom(...SUB.feeders.map((f) => f.id)), (nowMs, feederId) => {
        expect(resolveFeederStatus({ feederId, rotation: SUB.rotation, nowMs, hasUnresolvedFault: true })).toBe("FAULT");
        const schedule = statusFromSchedule(feederId, SUB.rotation, nowMs, undefined, false);
        expect(resolveFeederStatus({ feederId, rotation: SUB.rotation, nowMs, hasUnresolvedFault: false })).toBe(schedule);
      }),
    );
  });

  it("knows which statuses mean the feeder is working", () => {
    expect(isInSupplyTurn("ACTIVE")).toBe(true);
    expect(isInSupplyTurn("COMPENSATION")).toBe(true);
    expect(isInSupplyTurn("QUEUED")).toBe(false);
    expect(isInSupplyTurn("FAULT")).toBe(false);
  });
});

describe("fault views", () => {
  const nowMs = Date.UTC(2026, 11, 3, 9, 42);
  const feeders = Object.fromEntries(SUB.feeders.map((f) => [f.id, f]));
  const on = SUB.feeders.find((f) => statusFromSchedule(f.id, SUB.rotation, nowMs) === "ACTIVE")!;
  const off = SUB.feeders.find((f) => statusFromSchedule(f.id, SUB.rotation, nowMs) === "QUEUED")!;
  const fault = (feederId: string, extra: Partial<Fault> = {}): Fault => ({
    feederId,
    category: "UNKNOWN",
    lostMinutes: 10,
    outageStartMs: nowMs - 10 * MIN,
    loggedAtMs: nowMs - 10 * MIN,
    resolved: false,
    ...extra,
  });

  const build = (faults: Fault[]) => {
    const statuses: Record<string, FeederStatus> = {};
    for (const f of SUB.feeders) {
      statuses[f.id] = resolveFeederStatus({
        feederId: f.id,
        rotation: SUB.rotation,
        nowMs,
        hasUnresolvedFault: faults.some((x) => x.feederId === f.id),
      });
    }
    return buildFeederViews({
      feeders,
      rotation: SUB.rotation,
      statuses,
      faults,
      compensation: {},
      order: computeQueueOrder(SUB.rotation, nowMs, {}),
      nowMs,
    });
  };

  it("shows a fault on the working feeder as a live fault", () => {
    const v = build([fault(on.id)]).find((x) => x.feeder.id === on.id)!;
    expect(v.phase).toBe("FAULT_UNKNOWN");
    expect(matchesPowerFilter(v, "FAULT", nowMs)).toBe(true);
    expect(matchesPowerFilter(v, "OFF", nowMs)).toBe(false);
    expect(matchesPowerFilter(v, "ON", nowMs)).toBe(false);
  });

  it("warns that power may be late when staff know of a fault before the turn", () => {
    const v = build([fault(off.id)]).find((x) => x.feeder.id === off.id)!;
    expect(v.phase).toBe("FAULT_AHEAD");
    expect(v.nextStartMs).toBeGreaterThan(nowMs);
    expect(matchesPowerFilter(v, "FAULT", nowMs)).toBe(true);
    expect(matchesPowerFilter(v, "OFF", nowMs)).toBe(false);
    expect(matchesPowerFilter(v, "UPCOMING", nowMs)).toBe(false);
  });

  it("keeps a known fault ahead of the turn available with its repair time", () => {
    const eta = nowMs + 30 * MIN;
    const v = build([fault(off.id, { category: "KNOWN", reason: "Pole replaced", etaMs: eta })]).find(
      (x) => x.feeder.id === off.id,
    )!;
    expect(v.phase).toBe("FAULT_AHEAD");
    expect(v.fault?.etaMs).toBe(eta);
  });

  it("returns to normal once the fault is resolved", () => {
    const v = build([]).find((x) => x.feeder.id === off.id)!;
    expect(v.phase).toBe("OFF");
  });
});
