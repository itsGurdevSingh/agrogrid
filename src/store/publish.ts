/**
 * Publish: turns the operator's draft into the real state farmers see.
 * Faults and scheduled cuts go through the substation store (so farmer alerts fire);
 * supply edits, permits and the balance ledger are written to the staff store.
 */
import type { DraftOp } from "@/lib/draft";
import { appendAudit } from "@/lib/registry";
import type { StaffUser } from "@/lib/staff-auth";
import { discardDraft, getDraft } from "./draftStore";
import { computeDraftView } from "./draftView";
import { getOps, takeId, updateOps } from "./opsStore";
import { actorAudit, type ActionResult } from "./staffActions";
import {
  getSnapshot,
  logFault,
  resolveFault,
  schedulePlannedCut,
  updateFaultEstimate,
  upgradeFaultToKnown,
  type MutationResult,
} from "./substationStore";

const fail = (error: string): ActionResult => ({ ok: false, error });

function replayError(r: MutationResult): string | undefined {
  if (r.ok) return undefined;
  return "message" in r && typeof r.message === "string" ? r.message : "The change was not accepted";
}

/** Replays the fault and cut operations through the substation store. */
function replay(substationId: string, op: DraftOp, nowMs: number): string | undefined {
  const options = { nowMs };
  switch (op.kind) {
    case "FAULT_LOG": {
      const known = op.category === "KNOWN" && op.etaMs !== undefined;
      return replayError(
        logFault(
          substationId,
          {
            feederId: op.feederId,
            category: op.category,
            ...(known ? { reason: op.reason ?? "", etaMs: op.etaMs as number } : {}),
            lostMinutes: known ? Math.max(1, Math.round(((op.etaMs as number) - op.startMs) / 60_000)) : 1,
            outageStartMs: op.startMs,
          },
          options,
        ),
      );
    }
    case "FAULT_ETA":
      return replayError(updateFaultEstimate(substationId, op.feederId, op.etaMs, options));
    case "FAULT_KNOWN":
      return replayError(upgradeFaultToKnown(substationId, op.feederId, op.reason, op.etaMs, options));
    case "FAULT_RESOLVE":
      return replayError(resolveFault(substationId, op.feederId, options));
    case "CUT_ADD":
      return replayError(
        schedulePlannedCut(
          substationId,
          { feederId: op.feederId, kind: "SCHEDULED", startMs: op.startMs, endMs: op.endMs, ...(op.note ? { note: op.note } : {}) },
          options,
        ),
      );
    default:
      return undefined;
  }
}

/**
 * Publishes the draft. Blocked while an operation cannot apply or the load would pass capacity.
 * Writes one registry entry per operation and one publish record with the balance effects.
 */
export function publishDraft(
  substationId: string,
  actor: StaffUser,
  nowMs: number,
  note: string,
  time: (ms: number) => string,
): ActionResult {
  const user = getOps(substationId).users.find((u) => u.id === actor.id);
  if (user === undefined || user.role !== "OPERATOR") return fail("Only the operator can publish");
  const draft = getDraft(substationId);
  if (draft.ops.length === 0) return fail("There is nothing to publish");
  const ops = getOps(substationId);
  const view = computeDraftView(getSnapshot(substationId), ops, draft.ops, user, nowMs, time);
  if (view.errors.length > 0) return fail(`Some changes cannot be applied: ${view.errors.map((e) => e.error).join("; ")}. Remove them and try again.`);
  if (view.problems.length > 0) {
    return fail(`More than ${ops.settings.capacity} feeder${ops.settings.capacity === 1 ? "" : "s"} would run at once from ${time(view.problems[0].startMs)}. Fix the overlap first.`);
  }
  for (const op of draft.ops) {
    const problem = replay(substationId, op, nowMs);
    if (problem !== undefined) return fail(problem);
  }
  const world = view.world;
  updateOps(substationId, (s) => {
    let state = { ...s, edits: world.edits, permits: world.permits, ledger: world.ledger };
    for (const op of draft.ops) {
      const t = takeId(state, "A-");
      const line = view.lines.find((l) => l.opId === op.id)?.text ?? op.kind;
      const override = op.kind === "PERMIT_CLOSE" && op.evidence !== undefined;
      state = {
        ...t.state,
        audit: appendAudit(
          t.state.audit,
          actorAudit(user, override ? "PERMIT_CLOSED_WITHOUT_CONFIRMATION" : op.kind, line, {
            feederIds: "feederId" in op ? [op.feederId] : [],
            ...(op.kind === "PERMIT_CLOSE" && op.evidence?.kind === "LETTER" ? { reason: op.evidence.letter.trim() } : {}),
            ...(op.kind === "PERMIT_CLOSE" && op.evidence?.kind === "IMAGE" ? { attachment: op.evidence.imageDataUrl } : {}),
          }),
          nowMs,
          t.id,
        ),
      };
    }
    const p = takeId(state, "PB-");
    return {
      ...p.state,
      publishes: [
        ...p.state.publishes,
        {
          id: p.id,
          atMs: nowMs,
          byId: user.id,
          byName: user.name,
          note: note.trim(),
          lines: view.lines.map((l) => l.text),
          balance: Object.entries(view.changes)
            .filter(([, minutes]) => minutes !== 0)
            .map(([feederId, minutes]) => ({ feederId, minutes })),
        },
      ],
    };
  });
  discardDraft(substationId);
  return { ok: true };
}
