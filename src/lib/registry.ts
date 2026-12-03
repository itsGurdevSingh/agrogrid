/**
 * Registry: append-only record of every staff action, with the name of the person
 * responsible. Pure module; ids come from a caller-supplied counter.
 */

import type { FeederId } from './types';

export type StaffRole = 'OPERATOR' | 'LINEMAN';

export interface AuditEntry {
  id: string;
  atMs: number;
  actorId: string;
  actorName: string;
  actorRole: StaffRole;
  /** Short code, e.g. "PERMIT_APPROVED". */
  action: string;
  /** One line in plain words. */
  summary: string;
  feederIds?: FeederId[];
  /** Why, when the person gave a reason. */
  reason?: string;
  /** Attached application image (data URL), if any. */
  attachment?: string;
}

export type AuditInput = Omit<AuditEntry, 'id' | 'atMs'>;

export const MAX_AUDIT_ENTRIES = 2000;

/** Returns a new log with the entry added at the end. The input log is not changed. */
export function appendAudit(log: readonly AuditEntry[], input: AuditInput, atMs: number, id: string): AuditEntry[] {
  const next = [...log, { ...input, id, atMs }];
  return next.length > MAX_AUDIT_ENTRIES ? next.slice(next.length - MAX_AUDIT_ENTRIES) : next;
}

/** Newest first, optionally limited to one actor or one feeder. */
export function filterAudit(
  log: readonly AuditEntry[],
  filter: { actorId?: string; feederId?: FeederId } = {},
): AuditEntry[] {
  return log
    .filter((e) => filter.actorId === undefined || e.actorId === filter.actorId)
    .filter((e) => filter.feederId === undefined || (e.feederIds ?? []).includes(filter.feederId))
    .slice()
    .reverse();
}
