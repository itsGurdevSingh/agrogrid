import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { sanitizeDraftOps, type DraftOp } from "../draft";
import { seedOps, type OpsState } from "../ops-state";
import { SEED_SUBSTATIONS } from "../seed";
import { applyPinAttempt } from "../staff-auth";
import { checkOperatorWrite, linemanConfirmWork, linemanReportFault, linemanRequestPermit, withAudit, withdrawPermit, type OpsContext } from "../staff-ops";
import { approvePermit } from "../permits";
import { publishPure } from "../../store/publish-core";
import { parseStateJson, seedStateJson } from "../../store/substationStore";

const SUB = SEED_SUBSTATIONS[0];
const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 3, 9, 0);
const base = seedOps(SUB.id);
const operator = base.users.find((u) => u.role === "OPERATOR")!;
const lineman = base.users.find((u) => u.role === "LINEMAN")!;
const otherLineman = base.users.filter((u) => u.role === "LINEMAN")[1]!;
const ctx: OpsContext = { knownFeederIds: new Set(SUB.feeders.map((f) => f.id)), feederName: (id) => id, nowMs: NOW };
const ownFeeder = lineman.feederIds[0];

function requested(): OpsState {
  const r = linemanRequestPermit(base, lineman, { feederIds: [ownFeeder], lane: "Canal road", reason: "Pole", startMs: NOW + HOUR, endMs: NOW + 3 * HOUR }, ctx);
  if (!r.ok) throw new Error(r.error);
  return r.ops;
}

describe("lineman actions", () => {
  it("requests a permit and records it under the lineman's name", () => {
    const ops = requested();
    expect(ops.permits).toHaveLength(1);
    expect(ops.audit.at(-1)?.actorId).toBe(lineman.id);
    expect(linemanRequestPermit(base, operator, { feederIds: [ownFeeder], lane: "x", reason: "y", startMs: NOW + HOUR, endMs: NOW + 2 * HOUR }, ctx).ok).toBe(false);
  });
  it("only the requester can withdraw, and only before it starts", () => {
    const ops = requested();
    const id = ops.permits[0].id;
    expect(withdrawPermit(ops, otherLineman, id, ctx).ok).toBe(false);
    expect(withdrawPermit(ops, lineman, id, ctx).ok).toBe(true);
  });
  it("confirms work only with a correct PIN after the start", () => {
    const ops = requested();
    const approved = approvePermit(ops.permits[0], { id: operator.id, name: operator.name }, NOW);
    if (!approved.ok) throw new Error(approved.error);
    const withApproved = { ...ops, permits: [approved.permit] };
    const later = { ...ctx, nowMs: NOW + 2 * HOUR };
    expect(linemanConfirmWork(withApproved, lineman, approved.permit.id, false, later).ok).toBe(false);
    expect(linemanConfirmWork(withApproved, lineman, approved.permit.id, true, ctx).ok).toBe(false);
    const done = linemanConfirmWork(withApproved, lineman, approved.permit.id, true, later);
    expect(done.ok && done.ops.permits[0].status).toBe("WORK_DONE");
  });
  it("reports faults only on the lineman's own feeders", () => {
    const other = SUB.feeders.map((f) => f.id).find((id) => !lineman.feederIds.includes(id))!;
    expect(linemanReportFault(base, lineman, { feederId: other, category: "UNKNOWN", startMs: NOW }, ctx).ok).toBe(false);
    expect(linemanReportFault(base, lineman, { feederId: ownFeeder, category: "KNOWN", startMs: NOW }, ctx).ok).toBe(false);
    const r = linemanReportFault(base, lineman, { feederId: ownFeeder, category: "KNOWN", reason: "Pole", etaMs: NOW + HOUR, startMs: NOW }, ctx);
    expect(r.ok && r.ops.faultReports).toHaveLength(1);
  });
});

describe("operator write check", () => {
  const entry = (actorId: string) => ({ actorId, actorName: "x", actorRole: "OPERATOR" as const, action: "A", summary: "s" });
  it("allows adding entries in your own name", () => {
    const prev = withAudit(base, entry(lineman.id), NOW);
    const next = withAudit(prev, entry(operator.id), NOW);
    expect(checkOperatorWrite(prev, next, operator.id)).toBeUndefined();
  });
  it("refuses changed, removed or someone else's entries", () => {
    const prev = withAudit(base, entry(lineman.id), NOW);
    expect(checkOperatorWrite(prev, { ...prev, audit: [] }, operator.id)).toBeDefined();
    expect(checkOperatorWrite(prev, { ...prev, audit: [{ ...prev.audit[0], summary: "changed" }] }, operator.id)).toBeDefined();
    expect(checkOperatorWrite(prev, withAudit(prev, entry(lineman.id), NOW), operator.id)).toBeDefined();
  });
  it("any change to an old entry is refused", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 8 }), (text) => {
        const prev = withAudit(base, entry(operator.id), NOW);
        fc.pre(text !== prev.audit[0].summary);
        const tampered = { ...prev, audit: [{ ...prev.audit[0], summary: text }] };
        expect(checkOperatorWrite(prev, tampered, operator.id)).toBeDefined();
      }),
    );
  });
});

describe("pin attempts", () => {
  it("locks after three wrong tries and ignores the PIN while locked", () => {
    let gate = { failedAttempts: 0, lockedUntilMs: null as number | null };
    for (let i = 0; i < 3; i += 1) gate = applyPinAttempt(gate, false, NOW).gate;
    expect(gate.lockedUntilMs).not.toBeNull();
    expect(applyPinAttempt(gate, true, NOW + 1000).outcome).toBe("blocked");
    expect(applyPinAttempt(gate, true, NOW + 31_000).outcome).toBe("ok");
  });
});

describe("draft from outside", () => {
  it("keeps well-formed operations and refuses malformed ones", () => {
    const good: DraftOp[] = [
      { id: "D1", kind: "RESHAPE", feederId: ownFeeder, next: { startMs: NOW, endMs: NOW + HOUR }, direction: "RIGHT" },
      { id: "D2", kind: "FAULT_LOG", feederId: ownFeeder, category: "UNKNOWN", startMs: NOW },
    ];
    expect(sanitizeDraftOps(good)).toEqual(good);
    expect(sanitizeDraftOps([{ id: "D3", kind: "DROP_TABLE" }])).toBeNull();
    expect(sanitizeDraftOps([{ id: "D4", kind: "RESHAPE", feederId: ownFeeder }])).toBeNull();
    expect(sanitizeDraftOps([{ id: "D5", kind: "CUT_ADD", feederId: ownFeeder, startMs: "soon", endMs: 1 }])).toBeNull();
    expect(sanitizeDraftOps("nope")).toBeNull();
  });
});

describe("publish on the server", () => {
  const snapshot = parseStateJson(seedStateJson(SUB.id))!;
  const time = (ms: number) => String(ms);
  it("writes faults, history and registry in the operator's name", () => {
    const r = publishPure({
      snapshot,
      ops: base,
      draftOps: [{ id: "D1", kind: "FAULT_LOG", feederId: ownFeeder, category: "UNKNOWN", startMs: NOW }],
      actor: operator,
      nowMs: NOW,
      note: "test",
      time,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.faults.some((f) => f.feederId === ownFeeder && !f.resolved)).toBe(true);
    expect(r.ops.publishes).toHaveLength(1);
    expect(r.ops.audit.every((a) => a.actorId === operator.id)).toBe(true);
    expect(checkOperatorWrite(base, r.ops, operator.id)).toBeUndefined();
  });
  it("refuses a lineman and an empty draft", () => {
    expect(publishPure({ snapshot, ops: base, draftOps: [], actor: operator, nowMs: NOW, note: "", time }).ok).toBe(false);
    expect(publishPure({ snapshot, ops: base, draftOps: [{ id: "D1", kind: "FAULT_RESOLVE", feederId: ownFeeder }], actor: lineman, nowMs: NOW, note: "", time }).ok).toBe(false);
  });
  it("an overlap already published does not block an unrelated change", () => {
    // Give every feeder the whole next day: far beyond capacity 1, already published.
    const edits = SUB.feeders.map((f, i) => ({ id: `E${i}`, feederId: f.id, kind: "ADD" as const, startMs: NOW, endMs: NOW + 24 * HOUR, byName: "Op" }));
    const r = publishPure({
      snapshot,
      ops: { ...base, edits },
      draftOps: [{ id: "D1", kind: "FAULT_LOG", feederId: ownFeeder, category: "UNKNOWN", startMs: NOW }],
      actor: operator,
      nowMs: NOW,
      note: "",
      time,
    });
    expect(r.ok).toBe(true);
  });
});
