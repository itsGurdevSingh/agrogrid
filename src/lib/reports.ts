/**
 * Pure Field_Report metadata helpers. No React, browser, clock or I/O
 * dependencies.
 * Requirements: 29.3, 29.4, 29.11, 30.2, 30.8, 30.9, 31.1
 */
import type { FeederId } from "./types";

export type IssueTag =
  | "FALLEN_POLE"
  | "TREE_ON_LINE"
  | "SPARKING_TRANSFORMER"
  | "BROKEN_WIRE"
  | "OTHER";

export const ISSUE_TAGS: readonly IssueTag[] = [
  "FALLEN_POLE",
  "TREE_ON_LINE",
  "SPARKING_TRANSFORMER",
  "BROKEN_WIRE",
  "OTHER",
];

export const MAX_NOTES_LENGTH = 500;
export const MAX_LOCATION_LENGTH = 120;

export interface FieldReportMeta {
  id: string;
  feederId: FeederId;
  tag: IssueTag;
  notes: string;
  createdAtMs: number;
  media?: { type: string; size: number };
  /** Where the farmer saw the problem (village or landmark), up to 120 characters. */
  location?: string;
  /** When the problem started (epoch ms), as entered by the farmer. */
  startedAtMs?: number;
  faultResolved?: boolean;
}

function isIssueTag(value: unknown): value is IssueTag {
  return (
    typeof value === "string" && (ISSUE_TAGS as readonly string[]).includes(value)
  );
}

/** Tag is required; notes are at most 500 characters. Tag is checked first. */
export function validateReportDraft(d: {
  tag?: IssueTag;
  notes: string;
}): { ok: true } | { ok: false; field: "tag" | "notes" } {
  if (!isIssueTag(d.tag)) return { ok: false, field: "tag" };
  if (typeof d.notes !== "string" || d.notes.length > MAX_NOTES_LENGTH) {
    return { ok: false, field: "notes" };
  }
  return { ok: true };
}

/**
 * Returns a normalized copy of the entry when it is a well-formed
 * FieldReportMeta, otherwise null. Never throws.
 */
function toMeta(entry: unknown): FieldReportMeta | null {
  if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
    return null;
  }
  const e = entry as Record<string, unknown>;
  if (typeof e.id !== "string" || e.id.length === 0) return null;
  if (typeof e.feederId !== "string") return null;
  if (!isIssueTag(e.tag)) return null;
  if (typeof e.notes !== "string") return null;
  if (typeof e.createdAtMs !== "number" || !Number.isFinite(e.createdAtMs)) {
    return null;
  }
  const meta: FieldReportMeta = {
    id: e.id,
    feederId: e.feederId,
    tag: e.tag,
    notes: e.notes,
    createdAtMs: e.createdAtMs,
  };
  if (e.media !== undefined) {
    const m = e.media as Record<string, unknown> | null;
    if (
      m === null ||
      typeof m !== "object" ||
      typeof m.type !== "string" ||
      typeof m.size !== "number" ||
      !Number.isFinite(m.size) ||
      m.size < 0
    ) {
      return null;
    }
    meta.media = { type: m.type, size: m.size };
  }
  if (e.location !== undefined) {
    if (typeof e.location !== "string" || e.location.length > MAX_LOCATION_LENGTH) return null;
    meta.location = e.location;
  }
  if (e.startedAtMs !== undefined) {
    if (typeof e.startedAtMs !== "number" || !Number.isFinite(e.startedAtMs)) return null;
    meta.startedAtMs = e.startedAtMs;
  }
  if (e.faultResolved !== undefined) {
    if (typeof e.faultResolved !== "boolean") return null;
    meta.faultResolved = e.faultResolved;
  }
  return meta;
}

/**
 * Keeps only well-formed reports whose feeder is known; skips malformed
 * entries. Never throws.
 */
export function sanitizeReports(
  raw: unknown[],
  knownFeederIds: FeederId[],
): FieldReportMeta[] {
  try {
    if (!Array.isArray(raw)) return [];
    const known = new Set<string>(knownFeederIds);
    const result: FieldReportMeta[] = [];
    for (let i = 0; i < raw.length; i++) {
      const meta = toMeta(raw[i]);
      if (meta !== null && known.has(meta.feederId)) result.push(meta);
    }
    return result;
  } catch {
    return [];
  }
}

/** Newest first; ties broken by id for determinism. Does not mutate input. */
export function reportsNewestFirst(all: FieldReportMeta[]): FieldReportMeta[] {
  return [...all].sort((a, b) =>
    b.createdAtMs !== a.createdAtMs
      ? b.createdAtMs - a.createdAtMs
      : a.id < b.id
        ? -1
        : a.id > b.id
          ? 1
          : 0,
  );
}

/** Reports for one feeder, newest first. */
export function reportsForFeeder(
  all: FieldReportMeta[],
  feederId: FeederId,
): FieldReportMeta[] {
  return reportsNewestFirst(all.filter((r) => r.feederId === feederId));
}

export function serializeReportMeta(m: FieldReportMeta): string {
  return JSON.stringify(m);
}

/** Parses a serialized report; returns null when unparseable or malformed. */
export function parseReportMeta(json: string): FieldReportMeta | null {
  try {
    return toMeta(JSON.parse(json));
  } catch {
    return null;
  }
}

