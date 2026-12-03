import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { buildFeederViews, matchesPowerFilter } from "../feeder-view";
import {
  activeCut,
  sanitizePlannedCuts,
  upcomingCut,
  validatePlannedCutInput,
  type PlannedCut,
} from "../planned-cuts";
import { computeQueueOrder, statusFromSchedule } from "../schedule-engine";
import { SEED_SUBSTATIONS } from "../seed";
import type { FeederStatus } from "../types";

const SUB = SEED_SUBSTATIONS[0];
const KNOWN = new Set(SUB.feeders.map((f) => f.id));
const FEEDER = SUB.feeders[0].id;
const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 3, 9, 42);

function cut(partial: Partial<PlannedCut> = {}): PlannedCut {
  return { id: "c1", feederId: FEEDER, kind: "SCHEDULED", startMs: NOW - HOUR, endMs: NOW + HOUR, ...partial };
}

function viewsWith(cuts: PlannedCut[], nowMs: number) {
  const feeders = Object.fromEntries(SUB.feeders.map((f) => [f.id, f]));
  const statuses: Record<string, FeederStatus> = {};
  for (const f of SUB.feeders) statuses[f.id] = statusFromSchedule(f.id, SUB.rotation, nowMs);
  return buildFeederViews({
    feeders,
    rotation: SUB.rotation,
    statuses,
    faults: [],
    compensation: {},
    plannedCuts: cuts,
    order: computeQueueOrder(SUB.rotation, nowMs, {}),
    nowMs,
  });
}

describe("validatePlannedCutInput", () => {
  it("accepts a scheduled cut and a permit with a trimmed note", () => {
    const a = validatePlannedCutInput({ feederId: FEEDER, kind: "SCHEDULED", startMs: 1, endMs: 2 }, KNOWN);
    expect(a.ok).toBe(true);
    const b = validatePlannedCutInput({ feederId: FEEDER, kind: "PERMIT", startMs: 1, endMs: 2, note: "  Line work  " }, KNOWN);
    expect(b.ok && b.value.note).toBe("Line work");
  });

  it("rejects bad kind, unknown feeder, empty window and long notes", () => {
    expect(validatePlannedCutInput({ feederId: "nope", kind: "SCHEDULED", startMs: 1, endMs: 2 }, KNOWN).ok).toBe(false);
    expect(validatePlannedCutInput({ feederId: FEEDER, kind: "OTHER", startMs: 1, endMs: 2 }, KNOWN).ok).toBe(false);
    expect(validatePlannedCutInput({ feederId: FEEDER, kind: "PERMIT", startMs: 5, endMs: 5 }, KNOWN).ok).toBe(false);
    expect(validatePlannedCutInput({ feederId: FEEDER, kind: "PERMIT", startMs: 1, endMs: 2, note: "x".repeat(121) }, KNOWN).ok).toBe(false);
  });

  it("never accepts an end at or before the start", () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer({ max: 0 }), (start, delta) => {
        const r = validatePlannedCutInput({ feederId: FEEDER, kind: "SCHEDULED", startMs: start, endMs: start + delta }, KNOWN);
        expect(r.ok).toBe(false);
      }),
    );
  });
});

describe("sanitizePlannedCuts", () => {
  it("drops malformed, duplicate and unknown-feeder entries", () => {
    const out = sanitizePlannedCuts(
      [cut(), cut(), { id: "x" }, null, cut({ id: "c2", feederId: "ghost" }), cut({ id: "c3", endMs: 0 })],
      KNOWN,
    );
    expect(out.map((c) => c.id)).toEqual(["c1"]);
    expect(sanitizePlannedCuts("nope", KNOWN)).toEqual([]);
  });
});

describe("activeCut and upcomingCut", () => {
  it("finds only cuts that cover the instant", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1000 }), fc.integer({ min: 1, max: 1000 }), fc.integer({ min: -2000, max: 3000 }), (start, len, now) => {
        const c = cut({ startMs: start, endMs: start + len });
        const found = activeCut([c], FEEDER, now);
        expect(found !== undefined).toBe(now >= start && now < start + len);
      }),
    );
  });

  it("ignores other feeders and picks the next upcoming cut", () => {
    const other = SUB.feeders[1].id;
    expect(activeCut([cut({ feederId: other })], FEEDER, NOW)).toBeUndefined();
    const later = cut({ id: "later", startMs: NOW + 2 * HOUR, endMs: NOW + 3 * HOUR });
    const soon = cut({ id: "soon", startMs: NOW + HOUR, endMs: NOW + 2 * HOUR });
    expect(upcomingCut([later, soon], FEEDER, NOW, NOW + 10 * HOUR)?.id).toBe("soon");
    expect(upcomingCut([later, soon], FEEDER, NOW, NOW + HOUR / 2)).toBeUndefined();
  });
});

describe("feeder views with planned cuts", () => {
  const on = viewsWith([], NOW).find((v) => v.phase === "ON")!;
  const off = viewsWith([], NOW).find((v) => v.phase === "OFF")!;

  it("turns the powered feeder into a scheduled cut while the cut runs", () => {
    const c = cut({ feederId: on.feeder.id, startMs: NOW - 10 * 60_000, endMs: NOW + 48 * 60_000 });
    const v = viewsWith([c], NOW).find((x) => x.feeder.id === on.feeder.id)!;
    expect(v.phase).toBe("CUT_SCHEDULED");
    expect(v.minutesLeft).toBe(48);
    expect(matchesPowerFilter(v, "CUT", NOW)).toBe(true);
    expect(matchesPowerFilter(v, "ON", NOW)).toBe(false);
  });

  it("uses the permit phase for permit work", () => {
    const c = cut({ feederId: on.feeder.id, kind: "PERMIT" });
    const v = viewsWith([c], NOW).find((x) => x.feeder.id === on.feeder.id)!;
    expect(v.phase).toBe("CUT_PERMIT");
  });

  it("marks an upcoming cut on a powered feeder without changing its phase", () => {
    const c = cut({ feederId: on.feeder.id, startMs: NOW + HOUR, endMs: NOW + 2 * HOUR });
    const v = viewsWith([c], NOW).find((x) => x.feeder.id === on.feeder.id)!;
    expect(v.phase).toBe("ON");
    expect(v.upcomingCut?.id).toBe("c1");
  });

  it("does not change a feeder that has no power anyway", () => {
    const c = cut({ feederId: off.feeder.id });
    const v = viewsWith([c], NOW).find((x) => x.feeder.id === off.feeder.id)!;
    expect(v.phase).toBe("OFF");
  });
});
