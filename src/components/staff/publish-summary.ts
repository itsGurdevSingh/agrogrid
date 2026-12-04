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

/** "06:00?14:00", with the day in front when it is not today. */
function rangeText(s: TimeSpan, fmt: Fmt, todayStartMs: number): string {
  const today = s.startMs >= todayStartMs && s.startMs < todayStartMs + 86_400_000;
  return `${today ? "" : `${fmt.day(s.startMs)} `}${fmt.time(s.startMs)}\u2013${fmt.time(s.endMs)}`;
}

/** One short line per change. Kind tags say what it is, so the text stays short. */
function lineFor(op: DraftOp, fmt: Fmt, todayStartMs: number, permits: readonly Permit[]): { feederIds: FeederId[]; line: Omit<ChangeLine, "opId" | "opIds"> } {
  const range = (r: TimeSpan) => rangeText(r, fmt, todayStartMs);
  const sep = " \u00b7 ";
  switch (op.kind) {
    case "RESHAPE": {
      if (op.old !== undefined && op.next !== undefined) {
        const moved = op.next.endMs - op.next.startMs === op.old.endMs - op.old.startMs;
        const verb = moved ? "Moved" : "Resized";
        // Same day for both: write the day once, at the end.
        const dayOf = (ms: number) => Math.floor((ms - todayStartMs) / 86_400_000);
        if (dayOf(op.old.startMs) === dayOf(op.next.startMs)) {
          const today = dayOf(op.old.startMs) === 0;
          const plain = (r: TimeSpan) => `${fmt.time(r.startMs)}\u2013${fmt.time(r.endMs)}`;
          return {
            feederIds: [op.feederId],
            line: { kind: "Supply", text: `${verb} ${plain(op.old)} \u2192 ${plain(op.next)}${today ? "" : `, ${fmt.day(op.old.startMs)}`}` },
          };
        }
        return { feederIds: [op.feederId], line: { kind: "Supply", text: `${verb} ${range(op.old)} \u2192 ${range(op.next)}` } };
      }
      if (op.next !== undefined) return { feederIds: [op.feederId], line: { kind: "Supply", text: `Extra ${range(op.next)}` } };
      return { feederIds: [op.feederId], line: { kind: "Supply", text: `Off ${op.old === undefined ? "" : range(op.old)}` } };
    }
    case "FAULT_LOG":
      return {
        feederIds: [op.feederId],
        line: {
          kind: "Fault",
          text:
            op.category === "KNOWN" && op.etaMs !== undefined
              ? `New${op.reason ? `${sep}${op.reason}` : ""}${sep}back by ${fmt.time(op.etaMs)}`
              : `New${sep}cause not found yet`,
        },
      };
    case "FAULT_ETA":
      return { feederIds: [op.feederId], line: { kind: "Fault", text: `Now back by ${fmt.time(op.etaMs)}` } };
    case "FAULT_KNOWN":
      return { feederIds: [op.feederId], line: { kind: "Fault", text: `Cause found${sep}${op.reason}` } };
    case "FAULT_RESOLVE":
      return { feederIds: [op.feederId], line: { kind: "Fault", text: "Resolved, power is back" } };
    case "CUT_ADD":
      return { feederIds: [op.feederId], line: { kind: "Cut", text: `${range(op)}${op.note ? `${sep}${op.note}` : ""}` } };
    case "PERMIT_CREATE":
      return { feederIds: [], line: { kind: "Permit", text: `New${sep}${op.lane}${sep}${range(op)}` } };
    case "PERMIT_APPROVE":
    case "PERMIT_REJECT":
    case "PERMIT_CLOSE": {
      const lane = permits.find((p) => p.id === op.permitId)?.lane ?? "permit";
      const verb = op.kind === "PERMIT_APPROVE" ? "Approve" : op.kind === "PERMIT_REJECT" ? "Reject" : op.evidence !== undefined ? "Revoke (on your responsibility)" : "Revoke";
      return { feederIds: [], line: { kind: "Permit", text: `${verb}${sep}${lane}` } };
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
