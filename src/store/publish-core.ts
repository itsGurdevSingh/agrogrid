/**
 * Publishing a draft as a pure function: the published substation state and staff data
 * after the operator's draft is applied. Used by the server; no browser, clock or I/O.
 */
import type { DraftOp } from "@/lib/draft";
import type { OpsState } from "@/lib/ops-state";
import { appendAudit } from "@/lib/registry";
import type { StaffUser } from "@/lib/staff-auth";
import type { SubstationState } from "@/lib/types";
import { computeDraftView } from "./draftView";
import type { SubstationSnapshot } from "./substationStore";
import { takeId } from "@/lib/ops-state";

export type PublishResult =
  | { ok: true; state: SubstationState; ops: OpsState }
  | { ok: false; error: string };

export function publishPure(input: {
  snapshot: SubstationSnapshot;
  ops: OpsState;
  draftOps: readonly DraftOp[];
  actor: StaffUser;
  nowMs: number;
  note: string;
  time: (ms: number) => string;
}): PublishResult {
  const { snapshot, ops, draftOps, actor, nowMs, note, time } = input;
  if (actor.role !== "OPERATOR") return { ok: false, error: "Only the operator can publish" };
  if (draftOps.length === 0) return { ok: false, error: "There is nothing to publish" };
  if (draftOps.length > 500) return { ok: false, error: "The draft is too large. Publish in smaller parts." };
  const view = computeDraftView(snapshot, ops, draftOps, { id: actor.id, name: actor.name, role: actor.role }, nowMs, time);
  if (view.errors.length > 0) {
    return { ok: false, error: `Some changes cannot be applied: ${view.errors.map((e) => e.error).join("; ")}. Remove them and try again.` };
  }
  if (view.problems.length > 0) {
    const cap = ops.settings.capacity;
    return { ok: false, error: `More than ${cap} feeder${cap === 1 ? "" : "s"} would run at once from ${time(view.problems[0].startMs)}. Fix the overlap first.` };
  }
  const world = view.world;
  let next: OpsState = { ...ops, edits: world.edits, permits: world.permits, ledger: world.ledger };
  for (const op of draftOps) {
    const t = takeId(next, "A-");
    const line = view.lines.find((l) => l.opId === op.id)?.text ?? op.kind;
    const override = op.kind === "PERMIT_CLOSE" && op.evidence !== undefined;
    next = {
      ...t.state,
      audit: appendAudit(
        t.state.audit,
        {
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: override ? "PERMIT_CLOSED_WITHOUT_CONFIRMATION" : op.kind,
          summary: line,
          feederIds: "feederId" in op ? [op.feederId] : op.kind === "PERMIT_CREATE" ? op.feederIds : [],
          ...(op.kind === "PERMIT_CLOSE" && op.evidence?.kind === "LETTER" ? { reason: op.evidence.letter.trim() } : {}),
          ...(op.kind === "PERMIT_CLOSE" && op.evidence?.kind === "IMAGE" ? { attachment: op.evidence.imageDataUrl } : {}),
        },
        nowMs,
        t.id,
      ),
    };
  }
  const p = takeId(next, "PB-");
  next = {
    ...p.state,
    publishes: [
      ...p.state.publishes,
      {
        id: p.id,
        atMs: nowMs,
        byId: actor.id,
        byName: actor.name,
        note: note.trim().slice(0, 300),
        lines: view.lines.map((l) => l.text),
        balance: Object.entries(view.changes)
          .filter(([, minutes]) => minutes !== 0)
          .map(([feederId, minutes]) => ({ feederId, minutes })),
      },
    ],
  };
  // Faults and scheduled cuts come from the draft world. Draft cut ids get a stable published id.
  const plannedCuts = world.plannedCuts.map((c) => (c.id.startsWith("draft-") ? { ...c, id: `cut-${actor.id}-${nowMs}-${c.id.slice(6)}` } : c));
  return { ok: true, state: { ...snapshot.state, faults: world.faults, plannedCuts }, ops: next };
}
