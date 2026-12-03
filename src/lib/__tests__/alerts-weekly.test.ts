import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  DEFAULT_ALERT_PREFS,
  alertTypeEnabled,
  parseAlertPrefs,
  sanitizeAlertPrefs,
  serializeAlertPrefs,
} from "../alert-prefs";
import { FAULT_GRACE_MIN, powerReadyAfterMs } from "../fault-grace";
import { faultAheadOutlook, type FeederView } from "../feeder-view";
import type { PlannedCut } from "../planned-cuts";
import { SEED_SUBSTATIONS } from "../seed";
import type { Fault } from "../types";
import { cellKey, markWeek, weekRows, weekStartDay } from "../weekly";

const SUB = SEED_SUBSTATIONS[0];
const MIN = 60_000;
const NOW = Date.UTC(2026, 11, 3, 9, 42);

describe("alert prefs", () => {
  it("has every alert type on by default, faults included", () => {
    for (const type of ["ACTIVE", "FAULT", "COMPENSATION", "SCHEDULE_CHANGE"] as const) {
      expect(alertTypeEnabled(DEFAULT_ALERT_PREFS, type)).toBe(true);
    }
  });

  it("switches off only the chosen type", () => {
    const prefs = { ...DEFAULT_ALERT_PREFS, fault: false };
    expect(alertTypeEnabled(prefs, "FAULT")).toBe(false);
    expect(alertTypeEnabled(prefs, "ACTIVE")).toBe(true);
  });

  it("round-trips and survives bad input", () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), fc.boolean(), (power, fault, makeUp, schedule) => {
        const prefs = { power, fault, makeUp, schedule };
        expect(parseAlertPrefs(serializeAlertPrefs(prefs))).toEqual(prefs);
      }),
    );
    expect(parseAlertPrefs("{not json")).toEqual(DEFAULT_ALERT_PREFS);
    expect(parseAlertPrefs(null)).toEqual(DEFAULT_ALERT_PREFS);
    expect(sanitizeAlertPrefs({ fault: "no", power: false })).toEqual({ ...DEFAULT_ALERT_PREFS, power: false });
  });
});

describe("fault grace", () => {
  it("adds the grace period to the repair estimate", () => {
    expect(powerReadyAfterMs(1_000_000)).toBe(1_000_000 + FAULT_GRACE_MIN * MIN);
  });

  const view = (fault: Partial<Fault> | undefined, nextStartMs?: number): FeederView =>
    ({
      phase: "FAULT_AHEAD",
      feeder: SUB.feeders[0],
      nextStartMs,
      fault: fault === undefined ? undefined : { feederId: SUB.feeders[0].id, lostMinutes: 1, outageStartMs: 0, loggedAtMs: 0, resolved: false, category: "KNOWN", ...fault },
    }) as unknown as FeederView;

  it("expects repair before the turn only when estimate plus grace fits", () => {
    const next = NOW + 120 * MIN;
    expect(faultAheadOutlook(view({ etaMs: next - FAULT_GRACE_MIN * MIN }, next))).toEqual({ kind: "before" });
    expect(faultAheadOutlook(view({ etaMs: next - FAULT_GRACE_MIN * MIN + 1 }, next))).toEqual({
      kind: "after",
      atMs: next + 1,
    });
  });

  it("is unknown without a known estimate", () => {
    expect(faultAheadOutlook(view({ category: "UNKNOWN" }, NOW + 60 * MIN))).toEqual({ kind: "unknown" });
    expect(faultAheadOutlook(view(undefined))).toEqual({ kind: "unknown" });
  });
});

describe("markWeek", () => {
  const rows = weekRows(SUB.rotation, weekStartDay(NOW, 0, 0));
  const flat = rows.flatMap((r) => r.cells.map((c) => ({ day: r.day, cell: c })));
  const working = flat.find((x) => x.cell.window !== undefined && x.cell.window.startMs <= NOW && x.cell.window.endMs > NOW)!;
  const feederId = working.cell.feederId;
  const fault = (extra: Partial<Fault>): Fault => ({
    feederId,
    category: "UNKNOWN",
    lostMinutes: 5,
    outageStartMs: NOW - 5 * MIN,
    loggedAtMs: NOW - 5 * MIN,
    resolved: false,
    ...extra,
  });

  it("marks the running window as a live fault", () => {
    const marks = markWeek(rows, [fault({})], [], NOW);
    expect(marks.get(cellKey(working.day, working.cell.block))?.fault).toBe("LIVE");
  });

  it("keeps an unknown fault on its own day only", () => {
    const marks = markWeek(rows, [fault({})], [], NOW);
    const todayRotationDay = working.day;
    const marked = [...marks.entries()].filter(([, m]) => m.fault !== undefined).map(([k]) => Number(k.split(":")[0]));
    expect(marked.length).toBeGreaterThan(0);
    expect(marked.every((day) => day === todayRotationDay)).toBe(true);
  });

  it("does not spread an unknown fault to later days of the week", () => {
    const marks = markWeek(rows, [fault({})], [], NOW);
    const later = rows.filter((r) => r.day > working.day);
    for (const row of later) {
      for (const cell of row.cells) {
        expect(marks.get(cellKey(row.day, cell.block))?.fault).toBeUndefined();
      }
    }
  });
  it("marks a known fault ahead of the turn up to the estimate plus grace", () => {
    const later = flat
      .filter((x) => x.cell.window !== undefined && x.cell.window.startMs > NOW && x.cell.feederId === feederId)
      .sort((a, b) => a.cell.window!.startMs - b.cell.window!.startMs)[0];
    if (later === undefined) return; // the feeder has no later window this week
    const etaMs = later.cell.window!.startMs - FAULT_GRACE_MIN * MIN + 10 * MIN;
    const marks = markWeek(rows, [fault({ category: "KNOWN", etaMs, outageStartMs: NOW - MIN })], [], NOW);
    expect(marks.get(cellKey(later.day, later.cell.block))?.fault).toBe("AHEAD");
  });

  it("ignores resolved faults and past windows", () => {
    const marks = markWeek(rows, [fault({ resolved: true })], [], NOW);
    expect([...marks.values()].some((m) => m.fault !== undefined)).toBe(false);
  });

  it("marks cells that overlap a planned cut", () => {
    const w = working.cell.window!;
    const cut: PlannedCut = { id: "c", feederId, kind: "PERMIT", startMs: w.startMs + MIN, endMs: w.startMs + 30 * MIN };
    const marks = markWeek(rows, [], [cut], NOW);
    expect(marks.get(cellKey(working.day, working.cell.block))?.cuts[0]?.id).toBe("c");
  });
});

