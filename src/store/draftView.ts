import { capacityProblems, applyDraft, balanceChanges, describeOp, type DraftContext, type DraftOp, type DraftResult, type World } from "@/lib/draft";
import type { TimeSpan } from "@/lib/intervals";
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
  /** Where the load would pass capacity. Publishing is blocked while there are any. */
  problems: TimeSpan[];
}

/** Days before and after now that the capacity check covers. */
const CHECK_BEFORE_DAYS = 1;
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
  const dayStart = Math.floor(nowMs / MS_PER_DAY) * MS_PER_DAY;
  return {
    ...result,
    ctx,
    published,
    lines: draftOps.map((op) => ({ opId: op.id, text: describeOp(op, ctx, published.permits) })),
    changes: balanceChanges(published, result.world, feederIds, nowMs),
    problems: capacityProblems(result.world, ctx, dayStart - CHECK_BEFORE_DAYS * MS_PER_DAY, dayStart + CHECK_AFTER_DAYS * MS_PER_DAY),
  };
}
