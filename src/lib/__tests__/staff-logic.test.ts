import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  balanceOf,
  entryState,
  makeLedgerEntry,
  nextExpiryMs,
  suggestTransfers,
  writtenOffMinutes,
} from "../balance";
import { chartSegments } from "../day-chart";
import { normalizeSpans, subtractSpans, totalMinutes, unionSpans, type TimeSpan } from "../intervals";
import {
  approvePermit,
  cancelPermit,
  closePermit,
  confirmWorkDone,
  permitCuts,
  rejectPermit,
  requestPermit,
  type Permit,
} from "../permits";
import { appendAudit, filterAudit } from "../registry";
import { SEED_SUBSTATIONS } from "../seed";
import {
  applySupplyEdits,
  baseSupplySpans,
  editDeltaMinutes,
  effectiveSupplySpans,
  validateSupplyEdit,
  type SupplyEdit,
} from "../supply-plan";
import type { Fault, FeederStatus } from "../types";

const SUB = SEED_SUBSTATIONS[0];
const IDS = SUB.feeders.map((f) => f.id);
const KNOWN = new Set(IDS);
const F1 = IDS[0];
const F2 = IDS[1];
const HOUR = 3_600_000;
const MIN = 60_000;
const DAY0 = Date.UTC(2026, 11, 3, 0, 0);
const NOW = DAY0 + 9 * HOUR;

const spanArb = fc
  .tuple(fc.integer({ min: 0, max: 1000 }), fc.integer({ min: 0, max: 200 }))
  .map(([s, l]): TimeSpan => ({ startMs: s, endMs: s + l }));

describe("interval algebra", () => {
  it("normalize is idempotent and sorted", () => {
    fc.assert(
      fc.property(fc.array(spanArb, { maxLength: 8 }), (spans) => {
        const once = normalizeSpans(spans);
        expect(normalizeSpans(once)).toEqual(once);
        for (let i = 1; i < once.length; i += 1) expect(once[i].startMs).toBeGreaterThan(once[i - 1].endMs);
      }),
    );
  });
  it("a - b never overlaps b and a - b + b covers a", () => {
    fc.assert(
      fc.property(fc.array(spanArb, { maxLength: 6 }), fc.array(spanArb, { maxLength: 6 }), (a, b) => {
        const diff = subtractSpans(a, b);
        expect(totalMinutesRaw(subtractSpans(diff, subtractSpans(diff, b)))).toBe(0);
        expect(unionSpans(diff, b)).toEqual(unionSpans(normalizeSpans(a), b));
      }),
    );
  });
  it("counts minutes", () => {
    expect(totalMinutes([{ startMs: 0, endMs: 90 * MIN }])).toBe(90);
  });
});

function totalMinutesRaw(spans: TimeSpan[]): number {
  return spans.reduce((n, s) => n + (s.endMs - s.startMs), 0);
}

describe("supply plan", () => {
  const rotation = SUB.rotation;
  const dayEnd = DAY0 + 24 * HOUR;
  const edit = (kind: "ADD" | "REMOVE", feederId: string, from: number, to: number): SupplyEdit => ({
    id: `${kind}${from}`,
    feederId,
    kind,
    startMs: from,
    endMs: to,
    byName: "Op",
  });

  it("the three blocks cover the whole day across feeders", () => {
    const total = IDS.reduce((n, id) => n + totalMinutes(baseSupplySpans(id, rotation, DAY0, dayEnd)), 0);
    expect(total).toBe(24 * 60);
  });
  it("REMOVE shrinks and ADD extends supply", () => {
    const base = baseSupplySpans(F1, rotation, DAY0, dayEnd);
    const removed = effectiveSupplySpans(F1, rotation, [edit("REMOVE", F1, DAY0, dayEnd)], DAY0, dayEnd);
    expect(removed).toEqual([]);
    const added = effectiveSupplySpans(F1, rotation, [edit("ADD", F1, DAY0, dayEnd)], DAY0, dayEnd);
    expect(totalMinutes(added)).toBe(24 * 60);
    expect(totalMinutes(base)).toBeLessThanOrEqual(24 * 60);
  });
  it("a later edit wins over an earlier one", () => {
    const edits = [edit("REMOVE", F1, DAY0, dayEnd), edit("ADD", F1, DAY0 + HOUR, DAY0 + 2 * HOUR)];
    expect(totalMinutes(effectiveSupplySpans(F1, rotation, edits, DAY0, dayEnd))).toBe(60);
  });
  it("edit delta counts only real changes", () => {
    const before: TimeSpan[] = [{ startMs: 0, endMs: 60 * MIN }];
    expect(editDeltaMinutes(before, { kind: "ADD", startMs: 30 * MIN, endMs: 90 * MIN })).toBe(30);
    expect(editDeltaMinutes(before, { kind: "REMOVE", startMs: 30 * MIN, endMs: 90 * MIN })).toBe(30);
  });
  it("validates edits", () => {
    const ok = { feederId: F1, kind: "ADD" as const, startMs: 0, endMs: 30 * MIN, byName: "Op" };
    expect(validateSupplyEdit(ok, KNOWN).ok).toBe(true);
    expect(validateSupplyEdit({ ...ok, endMs: 0 }, KNOWN).ok).toBe(false);
    expect(validateSupplyEdit({ ...ok, feederId: "x" }, KNOWN).ok).toBe(false);
    expect(validateSupplyEdit({ ...ok, endMs: 30 * HOUR }, KNOWN).ok).toBe(false);
  });
  it("overlays edits on statuses without touching faults or the inputs", () => {
    const statuses: Record<string, FeederStatus> = { [F1]: "QUEUED", [F2]: "ACTIVE" };
    const frozen = JSON.stringify(statuses);
    const r = applySupplyEdits(statuses, {}, [edit("ADD", F1, NOW - HOUR, NOW + HOUR), edit("REMOVE", F2, NOW - HOUR, NOW + HOUR)], NOW);
    expect(r.statuses[F1]).toBe("COMPENSATION");
    expect(r.compensation[F1]?.durationMin).toBe(120);
    expect(r.statuses[F2]).toBe("QUEUED");
    expect(r.removedUntilMs[F2]).toBe(NOW + HOUR);
    expect(JSON.stringify(statuses)).toBe(frozen);
    const fault = applySupplyEdits({ [F1]: "FAULT" }, {}, [edit("ADD", F1, NOW - HOUR, NOW + HOUR)], NOW);
    expect(fault.statuses[F1]).toBe("FAULT");
  });
});

const PERSON = { id: "u1", name: "Lineman One" };
const OP = { id: "o1", name: "Operator One" };

function requested(): Permit {
  const r = requestPermit(
    { feederIds: [F1], lane: "Canal road", reason: "Pole shifting", startMs: NOW, endMs: NOW + 2 * HOUR },
    PERSON,
    KNOWN,
    NOW - HOUR,
    "P1",
  );
  if (!r.ok) throw new Error(r.error);
  return r.permit;
}

describe("permit workflow", () => {
  it("validates a request", () => {
    const bad = requestPermit({ feederIds: [], lane: "a", reason: "b", startMs: 1, endMs: 2 }, PERSON, KNOWN, 0, "x");
    expect(bad.ok).toBe(false);
    expect(requestPermit({ feederIds: ["zz"], lane: "a", reason: "b", startMs: 1, endMs: 2 }, PERSON, KNOWN, 0, "x").ok).toBe(false);
  });
  it("follows request -> approve -> confirm -> close", () => {
    const p = requested();
    const a = approvePermit(p, OP, NOW - HOUR);
    if (!a.ok) throw new Error(a.error);
    expect(confirmWorkDone(a.permit, PERSON, false, NOW + HOUR).ok).toBe(false);
    expect(confirmWorkDone(a.permit, { id: "other", name: "X" }, true, NOW + HOUR).ok).toBe(false);
    expect(confirmWorkDone(a.permit, PERSON, true, NOW - 1).ok).toBe(false);
    const c = confirmWorkDone(a.permit, PERSON, true, NOW + HOUR);
    if (!c.ok) throw new Error(c.error);
    const closed = closePermit(c.permit, OP, NOW + HOUR + MIN);
    expect(closed.ok && closed.permit.closeMode).toBe("CONFIRMED");
  });
  it("closing without confirmation needs evidence", () => {
    const a = approvePermit(requested(), OP, NOW - HOUR);
    if (!a.ok) throw new Error(a.error);
    expect(closePermit(a.permit, OP, NOW + HOUR).ok).toBe(false);
    expect(closePermit(a.permit, OP, NOW + HOUR, { kind: "LETTER", letter: "short" }).ok).toBe(false);
    expect(closePermit(a.permit, OP, NOW + HOUR, { kind: "IMAGE", imageDataUrl: "http://x" }).ok).toBe(false);
    const ok = closePermit(a.permit, OP, NOW + HOUR, { kind: "LETTER", letter: "Lineman phone is broken, work verified." });
    expect(ok.ok && ok.permit.closeMode).toBe("OVERRIDE");
  });
  it("rejects and cancels only in the right states", () => {
    const p = requested();
    expect(rejectPermit(p, OP, "", NOW).ok).toBe(false);
    expect(rejectPermit(p, OP, "Not needed", NOW).ok).toBe(true);
    expect(cancelPermit(p, PERSON, NOW).ok).toBe(true);
    const a = approvePermit(p, OP, NOW - HOUR);
    if (!a.ok) throw new Error(a.error);
    expect(cancelPermit(a.permit, OP, NOW + MIN).ok).toBe(false);
    expect(approvePermit(a.permit, OP, NOW).ok).toBe(false);
  });
  it("only approved or closed permits make cuts, and open ones overrun", () => {
    const p = requested();
    expect(permitCuts([p], NOW)).toEqual([]);
    const a = approvePermit(p, OP, NOW - HOUR);
    if (!a.ok) throw new Error(a.error);
    expect(permitCuts([a.permit], NOW)).toHaveLength(1);
    const late = permitCuts([a.permit], NOW + 5 * HOUR)[0];
    expect(late.endMs).toBeGreaterThan(NOW + 5 * HOUR);
    const closed = closePermit(a.permit, OP, NOW + HOUR, { kind: "LETTER", letter: "Lineman phone is broken, work verified." });
    if (!closed.ok) throw new Error(closed.error);
    expect(permitCuts([closed.permit], NOW + 5 * HOUR)[0].endMs).toBe(NOW + HOUR);
  });
});

describe("balance ledger", () => {
  const e = (feederId: string, minutes: number, atMs: number, hours = 24) => {
    const entry = makeLedgerEntry({ feederId, minutes, reason: "t", source: "MANUAL", byName: "Op" }, atMs, hours, `e${minutes}${atMs}`);
    if (entry === undefined) throw new Error("no entry");
    return entry;
  };
  it("ignores zero entries and clamps the window", () => {
    expect(makeLedgerEntry({ feederId: F1, minutes: 0, reason: "t", source: "MANUAL", byName: "Op" }, 0, 24, "x")).toBeUndefined();
    expect(e(F1, 10, 0, 9999).expiresAtMs).toBe(168 * HOUR);
  });
  it("sums open entries, writes off expired ones and keeps them", () => {
    const entries = [e(F1, 60, 0), e(F1, 30, 10 * HOUR), e(F2, -45, 0)];
    expect(balanceOf(entries, F1, 12 * HOUR)).toBe(90);
    expect(balanceOf(entries, F1, 25 * HOUR)).toBe(30);
    expect(writtenOffMinutes(entries, F1, 25 * HOUR)).toBe(60);
    expect(entryState(entries[0], 25 * HOUR)).toBe("WRITTEN_OFF");
    expect(nextExpiryMs(entries, F1, 12 * HOUR)).toBe(24 * HOUR);
    expect(nextExpiryMs(entries, F1, 100 * HOUR)).toBeUndefined();
    expect(entryState({ ...entries[0], waivedAtMs: 5 }, 1)).toBe("WAIVED");
    expect(balanceOf([{ ...entries[0], waivedAtMs: 5 }], F1, 1)).toBe(0);
  });
  it("suggested transfers never exceed what is owed or held and balance out", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: -300, max: 300 }), { minLength: 4, maxLength: 4 }), (vals) => {
        const balances = Object.fromEntries(IDS.map((id, i) => [id, vals[i]]));
        const out = suggestTransfers(balances);
        const net = { ...balances };
        for (const t of out) {
          expect(t.minutes).toBeGreaterThan(0);
          net[t.toFeederId] -= t.minutes;
          net[t.fromFeederId] += t.minutes;
        }
        for (const id of IDS) {
          if (balances[id] > 0) expect(net[id]).toBeGreaterThanOrEqual(0);
          if (balances[id] < 0) expect(net[id]).toBeLessThanOrEqual(0);
        }
      }),
    );
  });
});

describe("registry", () => {
  it("appends without changing the old log and filters newest first", () => {
    const base = appendAudit([], { actorId: "o1", actorName: "Op", actorRole: "OPERATOR", action: "A", summary: "one", feederIds: [F1] }, 1, "A1");
    const next = appendAudit(base, { actorId: "u1", actorName: "Li", actorRole: "LINEMAN", action: "B", summary: "two" }, 2, "A2");
    expect(base).toHaveLength(1);
    expect(next.map((x) => x.id)).toEqual(["A1", "A2"]);
    expect(filterAudit(next).map((x) => x.id)).toEqual(["A2", "A1"]);
    expect(filterAudit(next, { feederId: F1 }).map((x) => x.id)).toEqual(["A1"]);
    expect(filterAudit(next, { actorId: "u1" }).map((x) => x.id)).toEqual(["A2"]);
  });
});

describe("day chart", () => {
  const rotation = SUB.rotation;
  const base = { feederId: F1, rotation, edits: [], faults: [], cuts: [], nowMs: NOW };
  it("draws fault, permit and extra supply on their own kinds", () => {
    const fault: Fault = { feederId: F1, category: "KNOWN", reason: "Pole", etaMs: DAY0 + 11 * HOUR, lostMinutes: 60, outageStartMs: DAY0 + 10 * HOUR, loggedAtMs: DAY0 + 10 * HOUR, resolved: false };
    const edits: SupplyEdit[] = [{ id: "e", feederId: F1, kind: "ADD", startMs: DAY0, endMs: DAY0 + 24 * HOUR, byName: "Op" }];
    const cuts = [{ id: "p", feederId: F1, kind: "PERMIT" as const, startMs: DAY0 + HOUR, endMs: DAY0 + 2 * HOUR }];
    const kinds = new Set(chartSegments({ ...base, edits, faults: [fault], cuts }, DAY0, DAY0 + 24 * HOUR).map((s) => s.kind));
    expect(kinds.has("FAULT")).toBe(true);
    expect(kinds.has("PERMIT")).toBe(true);
    expect(kinds.has("EXTRA")).toBe(true);
  });
  it("clips every segment to the day", () => {
    const cuts = [{ id: "p", feederId: F1, kind: "SCHEDULED" as const, startMs: DAY0 - 5 * HOUR, endMs: DAY0 + 5 * HOUR }];
    for (const s of chartSegments({ ...base, cuts }, DAY0, DAY0 + 24 * HOUR)) {
      expect(s.startMs).toBeGreaterThanOrEqual(DAY0);
      expect(s.endMs).toBeLessThanOrEqual(DAY0 + 24 * HOUR);
    }
  });
});
