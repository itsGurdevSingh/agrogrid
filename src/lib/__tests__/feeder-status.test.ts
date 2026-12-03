import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { isInSupplyTurn, resolveFeederStatus } from "../feeder-status";
import { buildFeederViews, matchesPowerFilter } from "../feeder-view";
import { computeQueueOrder, statusFromSchedule } from "../schedule-engine";
import { SEED_SUBSTATIONS } from "../seed";
import type { Fault, FeederStatus } from "../types";

const SUB = SEED_SUBSTATIONS[0];
const NOW_RANGE = fc.integer({ min: 1_700_000_000_000, max: 1_900_000_000_000 });

describe("resolveFeederStatus", () => {
  it("only reports a fault while the feeder is in its supply turn", () => {
    fc.assert(
      fc.property(NOW_RANGE, fc.constantFrom(...SUB.feeders.map((f) => f.id)), (nowMs, feederId) => {
        const schedule = statusFromSchedule(feederId, SUB.rotation, nowMs, undefined, false);
        const withFault = resolveFeederStatus({ feederId, rotation: SUB.rotation, nowMs, hasUnresolvedFault: true });
        expect(withFault).toBe(isInSupplyTurn(schedule) ? "FAULT" : schedule);
        const without = resolveFeederStatus({ feederId, rotation: SUB.rotation, nowMs, hasUnresolvedFault: false });
        expect(without).toBe(schedule);
      }),
    );
  });

  it("keeps an off-turn feeder off even with an open fault", () => {
    const nowMs = Date.UTC(2026, 11, 3, 9, 42);
    const off = SUB.feeders.find((f) => statusFromSchedule(f.id, SUB.rotation, nowMs) === "QUEUED")!;
    expect(
      resolveFeederStatus({ feederId: off.id, rotation: SUB.rotation, nowMs, hasUnresolvedFault: true }),
    ).toBe("QUEUED");
  });
});

describe("fault filter and views", () => {
  const nowMs = Date.UTC(2026, 11, 3, 9, 42);
  const feeders = Object.fromEntries(SUB.feeders.map((f) => [f.id, f]));
  const on = SUB.feeders.find((f) => statusFromSchedule(f.id, SUB.rotation, nowMs) === "ACTIVE")!;
  const off = SUB.feeders.find((f) => statusFromSchedule(f.id, SUB.rotation, nowMs) === "QUEUED")!;
  const fault = (feederId: string): Fault => ({
    feederId,
    category: "UNKNOWN",
    lostMinutes: 10,
    outageStartMs: nowMs - 600_000,
    loggedAtMs: nowMs - 600_000,
    resolved: false,
  });

  const build = (faultOn: string[]) => {
    const faults = faultOn.map(fault);
    const statuses: Record<string, FeederStatus> = {};
    for (const f of SUB.feeders) {
      statuses[f.id] = resolveFeederStatus({
        feederId: f.id,
        rotation: SUB.rotation,
        nowMs,
        hasUnresolvedFault: faultOn.includes(f.id),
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

  it("shows a fault on the working feeder and keeps it out of Power off", () => {
    const v = build([on.id]).find((x) => x.feeder.id === on.id)!;
    expect(v.phase).toBe("FAULT_UNKNOWN");
    expect(matchesPowerFilter(v, "FAULT", nowMs)).toBe(true);
    expect(matchesPowerFilter(v, "OFF", nowMs)).toBe(false);
    expect(matchesPowerFilter(v, "ON", nowMs)).toBe(false);
  });

  it("keeps a feeder outside its turn off and remembers the open fault", () => {
    const v = build([off.id]).find((x) => x.feeder.id === off.id)!;
    expect(v.phase).toBe("OFF");
    expect(v.fault).toBeDefined();
    expect(matchesPowerFilter(v, "FAULT", nowMs)).toBe(false);
    expect(matchesPowerFilter(v, "OFF", nowMs)).toBe(true);
  });
});
