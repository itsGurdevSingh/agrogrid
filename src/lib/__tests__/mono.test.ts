import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { formatCountdown, formatDayLabel } from "../format-time";
import {
  PROGRESS_SEGMENTS,
  buildFeederViews,
  matchesPowerFilter,
  pickMainFeeder,
  type FeederView,
} from "../feeder-view";
import { validateMedia, MAX_MEDIA_BYTES } from "../media";
import { computeQueueOrder, rotationDayStartMs, statusFromSchedule } from "../schedule-engine";
import { SEED_SUBSTATIONS } from "../seed";
import type { FeederStatus } from "../types";
import { WEEK_COLUMNS, weekRows, weekStartDay, weekdayOf } from "../weekly";

const SUB = SEED_SUBSTATIONS[0];
const BASE_MS = Date.UTC(2026, 11, 3, 9, 42);

function viewsAt(nowMs: number): FeederView[] {
  const feeders = Object.fromEntries(SUB.feeders.map((f) => [f.id, f]));
  const statuses: Record<string, FeederStatus> = {};
  for (const f of SUB.feeders) statuses[f.id] = statusFromSchedule(f.id, SUB.rotation, nowMs);
  return buildFeederViews({
    feeders,
    rotation: SUB.rotation,
    statuses,
    faults: [],
    compensation: {},
    order: computeQueueOrder(SUB.rotation, nowMs, {}),
    nowMs,
  });
}

describe("formatCountdown", () => {
  it("formats hours and minutes", () => {
    expect(formatCountdown(258, "en")).toBe("4h 18m");
    expect(formatCountdown(60, "en")).toBe("1h");
    expect(formatCountdown(48, "en")).toBe("48m");
  });
  it("treats negative and non-finite input as zero", () => {
    expect(formatCountdown(-5, "en")).toBe("0m");
    expect(formatCountdown(Number.NaN, "en")).toBe("0m");
  });
  it("uses Punjabi unit letters", () => {
    expect(formatCountdown(258, "pa")).toContain("ਘੰ");
    expect(formatCountdown(258, "pa")).toContain("ਮਿੰ");
  });
});

describe("formatDayLabel", () => {
  it("labels a known date", () => {
    expect(formatDayLabel(BASE_MS, "en", 0)).toBe("Thu, 3 Dec");
  });
});

describe("weekly matrix", () => {
  it("starts every week on a Monday", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1_700_000_000_000, max: 1_900_000_000_000 }), fc.integer({ min: -3, max: 3 }), (now, offset) => {
        const start = weekStartDay(now, offset, 0);
        expect(weekdayOf(rotationDayStartMs(start), 0)).toBe(1);
      }),
    );
  });

  it("gives every feeder exactly one slot per day", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1_700_000_000_000, max: 1_900_000_000_000 }), (now) => {
        const rows = weekRows(SUB.rotation, weekStartDay(now, 0, 0));
        expect(rows).toHaveLength(7);
        for (const row of rows) {
          expect(row.cells.map((c) => c.block)).toEqual([...WEEK_COLUMNS]);
          expect(new Set(row.cells.map((c) => c.feederId)).size).toBe(4);
        }
      }),
    );
  });

  it("marks the night block as crossing midnight", () => {
    const row = weekRows(SUB.rotation, weekStartDay(BASE_MS, 0, 0))[0];
    const night = row.cells.find((c) => c.block === "C");
    expect(night?.window).toBeDefined();
    expect((night!.window!.endMs - night!.window!.startMs) / 3_600_000).toBe(8);
  });
});

describe("feeder views", () => {
  it("has at most one feeder on and a consistent timeline", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1_700_000_000_000, max: 1_900_000_000_000 }), (now) => {
        const views = viewsAt(now);
        expect(views).toHaveLength(4);
        expect(views.filter((v) => v.phase === "ON")).toHaveLength(1);
        for (const v of views) {
          expect(v.elapsedSegments).toBeGreaterThanOrEqual(0);
          expect(v.elapsedSegments).toBeLessThanOrEqual(PROGRESS_SEGMENTS);
          if (v.phase === "OFF") expect(v.nextStartMs!).toBeGreaterThan(now);
          if (v.phase === "ON") expect(v.minutesLeft!).toBeGreaterThanOrEqual(0);
        }
      }),
    );
  });

  it("is deterministic", () => {
    expect(viewsAt(BASE_MS)).toEqual(viewsAt(BASE_MS));
  });

  it("filters by power status", () => {
    const views = viewsAt(BASE_MS);
    expect(views.every((v) => matchesPowerFilter(v, "ALL", BASE_MS))).toBe(true);
    const on = views.filter((v) => matchesPowerFilter(v, "ON", BASE_MS));
    expect(on).toHaveLength(1);
    expect(views.filter((v) => matchesPowerFilter(v, "CUT", BASE_MS))).toHaveLength(0);
  });

  it("picks the stored main feeder only while it is followed", () => {
    const views = viewsAt(BASE_MS);
    const [a, b] = [views[0].feeder.id, views[1].feeder.id];
    expect(pickMainFeeder(views, new Set([a, b]), b)?.feeder.id).toBe(b);
    expect(pickMainFeeder(views, new Set([a]), b)?.feeder.id).toBe(a);
    expect(pickMainFeeder(views, new Set(), b)).toBeUndefined();
  });
});

describe("validateMedia", () => {
  it("accepts photos up to the limit", () => {
    expect(validateMedia({ type: "image/png", size: 1000 }).ok).toBe(true);
    expect(validateMedia({ type: "image/jpeg", size: MAX_MEDIA_BYTES }).ok).toBe(true);
  });
  it("rejects videos and oversized files", () => {
    expect(validateMedia({ type: "video/mp4", size: 1000 })).toEqual({ ok: false, reason: "wrong-type" });
    expect(validateMedia({ type: "image/png", size: MAX_MEDIA_BYTES + 1 })).toEqual({ ok: false, reason: "too-large" });
  });
});
