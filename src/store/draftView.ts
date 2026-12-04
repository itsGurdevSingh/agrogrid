import { capacityProblems, applyDraft, balanceChanges, describeOp, type DraftContext, type DraftOp, type DraftResult, type World } from "@/lib/draft";
import { subtractSpans, type TimeSpan } from "@/lib/intervals";
import { MS_PER_DAY } from "@/lib/schedule-engine";
import type { FeederId } from "@/lib/types";
import type { OpsState } from "./opsStore";
import type { SubstationSnapshot } from "./substationStore";

export interface DraftActor {
  id: string;
  name: string;
  role: "OPERATOR" | "LINEMAN";
}

export interface DraftView extends DraftResult {
  ctx: DraftContext;
  published: World;
  /** One line per operation, in order. */
  lines: Array<{ opId: string; text: string }>;
  /** Balance minutes each feeder gains (+) or loses (-) when the draft is published. */
  changes: Record<FeederId, number>;
  /** Where the draft makes the load pass capacity (from now on). Publishing is blocked while there are any. */
  problems: TimeSpan[];
  /** Overlaps already in the published schedule from now on. Shown, but they do not block publishing. */
  existingProblems: TimeSpan[];
}

/** Days after now that the capacity check covers. The past cannot be changed, so it is not checked. */
const CHECK_AFTER_DAYS = 14;

export function publishedWorld(snapshot: SubstationSnapshot, ops: OpsState): World {
  return {
    edits: ops.edits,
    faults: snapshot.state.faults,
    plannedCuts: snapshot.state.plannedCuts ?? [],
    permits: ops.permits,
    ledger: ops.ledger,
  };
}

/** Published world, draft world and everything the screens show about the draft. Pure. */
export function computeDraftView(
  snapshot: SubstationSnapshot,
  ops: OpsState,
  draftOps: readonly DraftOp[],
  actor: DraftActor,
  nowMs: number,
  time: (ms: number) => string,
): DraftView {
  const feederIds = Object.keys(snapshot.state.feeders);
  const ctx: DraftContext = {
    rotation: snapshot.state.rotation,
    capacity: ops.settings.capacity,
    windowHours: ops.settings.balanceWindowHours,
    nowMs,
    actor,
    feederIds,
    feederName: (id) => snapshot.state.feeders[id]?.name.en ?? id,
    time,
  };
  const published = publishedWorld(snapshot, ops);
  const result = applyDraft(published, draftOps, ctx);
  const from = nowMs;
  const to = nowMs + CHECK_AFTER_DAYS * MS_PER_DAY;
  const existingProblems = capacityProblems(published, ctx, from, to);
  const draftProblems = capacityProblems(result.world, ctx, from, to);
  return {
    ...result,
    ctx,
    published,
    lines: draftOps.map((op) => ({ opId: op.id, text: describeOp(op, ctx, published.permits) })),
    changes: balanceChanges(published, result.world, feederIds, nowMs),
    problems: subtractSpans(draftProblems, existingProblems),
    existingProblems,
  };
}
