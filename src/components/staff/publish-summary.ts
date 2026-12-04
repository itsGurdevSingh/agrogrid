/**
 * Turns a draft into a short, grouped summary for the publish dialog: one group per feeder
 * (with its balance effect), plus permits. Every change is a kind tag and one short sentence.
 */
import type { DraftOp } from "@/lib/draft";
import type { TimeSpan } from "@/lib/intervals";
import type { Permit } from "@/lib/permits";
import type { FeederId } from "@/lib/types";

export type ChangeKind = "Supply" | "Fault" | "Cut" | "Permit";

export interface ChangeLine {
  /** First draft operation of this line (React key). */
  opId: string;
  /** Every draft operation behind this line (a chain of moves of one window becomes one line). */
  opIds: string[];
  kind: ChangeKind;
  text: string;
  /** The change cannot be applied any more; the reason. */
  error?: string;
}

export interface FeederGroup {
  feederId: FeederId;
  lines: ChangeLine[];
  /** Balance minutes after publishing minus now (+ owed more, - got extra). */
  balance: number;
  /** True when the feeder only changes because another window took its time (capacity). */
  trimmedOnly: boolean;
}

export interface PublishSummary {
  groups: FeederGroup[];
  permits: ChangeLine[];
  counts: Record<ChangeKind, number>;
}

interface Fmt {
  time: (ms: number) => string;
  day: (ms: number) => string;
}

function spanText(s: TimeSpan, fmt: Fmt, todayStartMs: number): string {
  const sameDay = s.startMs >= todayStartMs && s.startMs < todayStartMs + 86_400_000;
  const from = sameDay ? fmt.time(s.startMs) : `${fmt.day(s.startMs)} ${fmt.time(s.startMs)}`;
  return `${from} to ${fmt.time(s.endMs)}`;
}

function lineFor(op: DraftOp, fmt: Fmt, todayStartMs: number, permits: readonly Permit[]): { feederIds: FeederId[]; line: Omit<ChangeLine, "opId" | "opIds"> } {
  const span = (s: TimeSpan) => spanText(s, fmt, todayStartMs);
  switch (op.kind) {
    case "RESHAPE": {
      if (op.old !== undefined && op.next !== undefined) {
        const moved = op.next.endMs - op.next.startMs === op.old.endMs - op.old.startMs;
        return { feederIds: [op.feederId], line: { kind: "Supply", text: `${moved ? "Moved" : "Changed"}: ${span(op.old)} now ${span(op.next)}` } };
      }
      if (op.next !== undefined) return { feederIds: [op.feederId], line: { kind: "Supply", text: `Extra power ${span(op.next)}` } };
      return { feederIds: [op.feederId], line: { kind: "Supply", text: `No power ${op.old === undefined ? "" : span(op.old)}` } };
    }
    case "FAULT_LOG":
      return {
        feederIds: [op.feederId],
        line: {
          kind: "Fault",
          text:
            op.category === "KNOWN" && op.etaMs !== undefined
              ? `New fault${op.reason ? ` (${op.reason})` : ""}, back by ${fmt.time(op.etaMs)}`
              : `New fault, cause not found yet`,
        },
      };
    case "FAULT_ETA":
      return { feederIds: [op.feederId], line: { kind: "Fault", text: `Fault now back by ${fmt.time(op.etaMs)}` } };
    case "FAULT_KNOWN":
      return { feederIds: [op.feederId], line: { kind: "Fault", text: `Fault cause found: ${op.reason}` } };
    case "FAULT_RESOLVE":
      return { feederIds: [op.feederId], line: { kind: "Fault", text: "Fault resolved, power is back" } };
    case "CUT_ADD":
      return { feederIds: [op.feederId], line: { kind: "Cut", text: `Scheduled cut ${span(op)}${op.note ? ` (${op.note})` : ""}` } };
    case "PERMIT_CREATE":
      return { feederIds: [], line: { kind: "Permit", text: `New permit work at ${op.lane}, ${span(op)}` } };
    case "PERMIT_APPROVE":
    case "PERMIT_REJECT":
    case "PERMIT_CLOSE": {
      const lane = permits.find((p) => p.id === op.permitId)?.lane ?? "a permit";
      const verb = op.kind === "PERMIT_APPROVE" ? "Approve" : op.kind === "PERMIT_REJECT" ? "Reject" : op.evidence !== undefined ? "Revoke (you take responsibility)" : "Revoke, power returns";
      return { feederIds: [], line: { kind: "Permit", text: `${verb}: ${lane}` } };
    }
  }
}

export function summarizeDraft(input: {
  ops: readonly DraftOp[];
  errors: ReadonlyArray<{ opId: string; error: string }>;
  changes: Readonly<Record<FeederId, number>>;
  feederIds: readonly FeederId[];
  permits: readonly Permit[];
  fmt: Fmt;
  todayStartMs: number;
}): PublishSummary {
  const { ops, errors, changes, feederIds, permits, fmt, todayStartMs } = input;
  const errorOf = new Map(errors.map((e) => [e.opId, e.error]));
  // Join a chain of moves of the same window (each step starts where the last ended) into one change.
  type Reshape = Extract<DraftOp, { kind: "RESHAPE" }>;
  const merged: Array<{ op: DraftOp; ids: string[] }> = [];
  for (const op of ops) {
    if (op.kind === "RESHAPE" && op.old !== undefined) {
      const old = op.old;
      const prev = merged.findLast(
        (m): m is { op: Reshape; ids: string[] } =>
          m.op.kind === "RESHAPE" && m.op.feederId === op.feederId && m.op.next !== undefined && m.op.next.startMs === old.startMs && m.op.next.endMs === old.endMs,
      );
      if (prev !== undefined) {
        const joined: Reshape = { id: prev.op.id, kind: "RESHAPE", feederId: op.feederId };
        if (prev.op.old !== undefined) joined.old = prev.op.old;
        if (op.next !== undefined) joined.next = op.next;
        if (op.direction !== undefined) joined.direction = op.direction;
        prev.op = joined;
        prev.ids.push(op.id);
        continue;
      }
    }
    merged.push({ op, ids: [op.id] });
  }
  const byFeeder = new Map<FeederId, ChangeLine[]>();
  const permitLines: ChangeLine[] = [];
  const counts: Record<ChangeKind, number> = { Supply: 0, Fault: 0, Cut: 0, Permit: 0 };
  for (const { op, ids: opIds } of merged) {
    // A window added and then removed again in the same draft changes nothing to show.
    if (op.kind === "RESHAPE" && op.old === undefined && op.next === undefined) continue;
    const { feederIds: ids, line } = lineFor(op, fmt, todayStartMs, permits);
    const err = opIds.map((i) => errorOf.get(i)).find((e) => e !== undefined);
    const full: ChangeLine = { opId: op.id, opIds, ...line, ...(err === undefined ? {} : { error: err }) };
    counts[line.kind] += 1;
    if (ids.length === 0) permitLines.push(full);
    for (const id of ids) byFeeder.set(id, [...(byFeeder.get(id) ?? []), full]);
  }
  const groups: FeederGroup[] = [];
  for (const id of feederIds) {
    const lines = byFeeder.get(id) ?? [];
    const balance = changes[id] ?? 0;
    if (lines.length === 0 && balance === 0) continue;
    groups.push({ feederId: id, lines, balance, trimmedOnly: lines.length === 0 });
  }
  return { groups, permits: permitLines, counts };
}
