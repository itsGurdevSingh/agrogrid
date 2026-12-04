import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { balanceOf } from "../balance";
import { overloadSpans, trimForCapacity } from "../capacity";
import { applyDraft, applyOp, balanceChanges, capacityProblems, type DraftContext, type DraftOp, type World } from "../draft";
import { SEED_SUBSTATIONS } from "../seed";
import { totalMinutes } from "../intervals";
import { effectiveSupplySpans } from "../supply-plan";

const SUB = SEED_SUBSTATIONS[0];
const IDS = SUB.feeders.map((f) => f.id);
const HOUR = 3_600_000;
const MIN = 60_000;
const DAY0 = Date.UTC(2026, 11, 3, 0, 0);
const NOW = DAY0 + 9 * HOUR;
const EMPTY: World = { edits: [], faults: [], plannedCuts: [], permits: [], ledger: [] };

function ctx(capacity = 1): DraftContext {
  return {
    rotation: SUB.rotation,
    capacity,
    windowHours: 24,
    nowMs: NOW,
    actor: { id: "o1", name: "Op", role: "OPERATOR" },
    feederIds: IDS,
    feederName: (id) => id,
    time: (ms) => String(ms),
  };
}

const span = (a: number, b: number) => ({ startMs: DAY0 + a * HOUR, endMs: DAY0 + b * HOUR });
const day = (w: World, c: DraftContext) => Object.fromEntries(IDS.map((id) => [id, effectiveSupplySpans(id, c.rotation, w.edits, DAY0, DAY0 + 24 * HOUR)]));

describe("capacity", () => {
  it("finds overload only where more than capacity overlap", () => {
    const supply = { a: [span(0, 10)], b: [span(8, 12)], c: [span(12, 14)] };
    expect(overloadSpans(supply, 1)).toEqual([span(8, 10)]);
    expect(overloadSpans(supply, 2)).toEqual([]);
  });
  it("trims the next upcoming section, by direction", () => {
    const others = { a: [span(6, 10)], b: [span(10, 14)] };
    const right = trimForCapacity({ added: span(8, 12), others, capacity: 1, direction: "RIGHT" });
    expect(right).toEqual([
      { feederId: "a", startMs: span(8, 10).startMs, endMs: span(8, 10).endMs },
      { feederId: "b", startMs: span(10, 12).startMs, endMs: span(10, 12).endMs },
    ]);
    const two = trimForCapacity({ added: span(8, 12), others, capacity: 2, direction: "RIGHT" });
    expect(two).toEqual([]);
  });
  it("trimming always leaves the load within capacity", () => {
    const arb = fc.tuple(fc.integer({ min: 0, max: 20 }), fc.integer({ min: 1, max: 4 }));
    fc.assert(
      fc.property(fc.array(arb, { minLength: 3, maxLength: 3 }), arb, fc.integer({ min: 1, max: 3 }), fc.constantFrom("LEFT", "RIGHT", "BOTH"), (os, add, capacity, dir) => {
        const others = Object.fromEntries(os.map(([s, l], i) => [`f${i}`, [span(s, s + l)]]));
        const added = span(add[0], add[0] + add[1]);
        // Others alone are within capacity only if they do not overlap beyond it; make that so first.
        const base = overloadSpans(others, capacity);
        fc.pre(base.length === 0);
        const trims = trimForCapacity({ added, others, capacity, direction: dir as "LEFT" | "RIGHT" | "BOTH" });
        const after: Record<string, { startMs: number; endMs: number }[]> = { __x: [added] };
        for (const [id, spans] of Object.entries(others)) {
          const cut = trims.filter((t) => t.feederId === id).map((t) => ({ startMs: t.startMs, endMs: t.endMs }));
          after[id] = cut.length === 0 ? spans : spans.flatMap((s) => {
            let parts = [s];
            for (const c of cut) parts = parts.flatMap((p) => (c.endMs <= p.startMs || c.startMs >= p.endMs ? [p] : [{ startMs: p.startMs, endMs: Math.max(p.startMs, c.startMs) }, { startMs: Math.min(p.endMs, c.endMs), endMs: p.endMs }].filter((q) => q.endMs > q.startMs)));
            return parts;
          });
        }
        expect(overloadSpans(after, capacity)).toEqual([]);
      }),
    );
  });
});

describe("draft", () => {
  it("adding supply trims the overlapping neighbour and moves balance to it", () => {
    const c = ctx();
    const id = IDS.find((f) => totalMinutes(effectiveSupplySpans(f, c.rotation, [], DAY0 + 8 * HOUR, DAY0 + 9 * HOUR)) === 0) as string;
    const op: DraftOp = { id: "D1", kind: "RESHAPE", feederId: id, next: span(8, 10), direction: "RIGHT" };
    const r = applyOp(EMPTY, op, c);
    expect(r.error).toBeUndefined();
    expect(capacityProblems(r.world, c, DAY0, DAY0 + 24 * HOUR)).toEqual([]);
    const changes = balanceChanges(EMPTY, r.world, IDS, NOW);
    expect(changes[id]).toBeLessThan(0);
    expect(Object.values(changes).reduce((a, b) => a + b, 0)).toBe(0);
  });
  it("moving a window keeps its length and the capacity", () => {
    const c = ctx();
    // Take a real block from the engine (block times follow the village wall clock), then move it 1 h later.
    const at = DAY0 + 15 * HOUR;
    const owner = IDS.find((f) => totalMinutes(effectiveSupplySpans(f, c.rotation, [], at, at + HOUR)) > 0) as string;
    const old = effectiveSupplySpans(owner, c.rotation, [], at - 12 * HOUR, at + 12 * HOUR).find((s) => s.startMs <= at && s.endMs > at)!;
    const next = { startMs: old.startMs + HOUR, endMs: old.endMs + HOUR };
    const r = applyOp(EMPTY, { id: "D2", kind: "RESHAPE", feederId: owner, old, next, direction: "RIGHT" }, c);
    expect(r.error).toBeUndefined();
    const mine = effectiveSupplySpans(owner, c.rotation, r.world.edits, old.startMs, next.endMs);
    expect(totalMinutes(mine)).toBe(8 * 60);
    expect(capacityProblems(r.world, c, DAY0, DAY0 + 24 * HOUR)).toEqual([]);
  });
  it("rejects tiny windows and applies faults, cuts and a draft balance", () => {
    const c = ctx();
    expect(applyOp(EMPTY, { id: "D3", kind: "RESHAPE", feederId: IDS[0], next: { startMs: DAY0, endMs: DAY0 + MIN } }, c).error).toBeDefined();
    const ops: DraftOp[] = [
      { id: "D4", kind: "FAULT_LOG", feederId: IDS[0], category: "UNKNOWN", startMs: NOW - HOUR },
      { id: "D5", kind: "FAULT_KNOWN", feederId: IDS[0], reason: "Pole", etaMs: NOW + HOUR },
      { id: "D6", kind: "CUT_ADD", feederId: IDS[1], startMs: NOW, endMs: NOW + HOUR },
      { id: "D7", kind: "FAULT_RESOLVE", feederId: IDS[0] },
    ];
    const r = applyDraft(EMPTY, ops, c);
    expect(r.errors).toEqual([]);
    expect(r.world.faults[0].resolved).toBe(true);
    expect(r.world.plannedCuts).toHaveLength(1);
    expect(balanceOf(r.world.ledger, IDS[0], NOW)).toBeGreaterThanOrEqual(0);
  });
  it("reports operations that cannot apply and keeps the rest", () => {
    const r = applyDraft(EMPTY, [{ id: "X", kind: "PERMIT_APPROVE", permitId: "nope" }, { id: "Y", kind: "CUT_ADD", feederId: IDS[0], startMs: NOW, endMs: NOW + HOUR }], ctx());
    expect(r.errors.map((e) => e.opId)).toEqual(["X"]);
    expect(r.world.plannedCuts).toHaveLength(1);
  });
  it("does not change the published world", () => {
    const frozen = JSON.stringify(EMPTY);
    applyDraft(EMPTY, [{ id: "Z", kind: "RESHAPE", feederId: IDS[0], next: span(1, 3) }], ctx());
    expect(JSON.stringify(EMPTY)).toBe(frozen);
    expect(day(EMPTY, ctx())[IDS[0]]).toBeDefined();
  });
});
