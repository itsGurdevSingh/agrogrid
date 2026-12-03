/**
 * Supply balance ledger. Positive minutes: the feeder is owed supply (fault, removed window).
 * Negative minutes: the feeder received extra supply. Entries expire after the balance
 * window and are then written off, but stay in history. Compensation is always the
 * operator's own decision; nothing here acts on its own. Pure module.
 */

import type { FeederId } from './types';

export type LedgerSource = 'FAULT' | 'EDIT' | 'MANUAL';

export interface LedgerEntry {
  id: string;
  feederId: FeederId;
  /** Signed whole minutes, never 0. */
  minutes: number;
  atMs: number;
  expiresAtMs: number;
  reason: string;
  source: LedgerSource;
  byName: string;
  /** The edit or fault this entry came from. */
  refId?: string;
  /** Set when the operator waived the entry. */
  waivedAtMs?: number;
}

export type EntryState = 'OPEN' | 'WRITTEN_OFF' | 'WAIVED';

export const DEFAULT_BALANCE_WINDOW_HOURS = 24;
export const MIN_BALANCE_WINDOW_HOURS = 1;
export const MAX_BALANCE_WINDOW_HOURS = 168;

export function clampBalanceWindowHours(hours: number): number {
  if (!Number.isFinite(hours)) return DEFAULT_BALANCE_WINDOW_HOURS;
  return Math.min(MAX_BALANCE_WINDOW_HOURS, Math.max(MIN_BALANCE_WINDOW_HOURS, Math.round(hours)));
}

export function makeLedgerEntry(
  input: { feederId: FeederId; minutes: number; reason: string; source: LedgerSource; byName: string },
  atMs: number,
  windowHours: number,
  id: string,
): LedgerEntry | undefined {
  const minutes = Math.round(input.minutes);
  if (!Number.isFinite(minutes) || minutes === 0) return undefined;
  return {
    id,
    feederId: input.feederId,
    minutes,
    atMs,
    expiresAtMs: atMs + clampBalanceWindowHours(windowHours) * 3_600_000,
    reason: input.reason,
    source: input.source,
    byName: input.byName,
  };
}

export function entryState(entry: LedgerEntry, nowMs: number): EntryState {
  if (entry.waivedAtMs !== undefined) return 'WAIVED';
  return nowMs >= entry.expiresAtMs ? 'WRITTEN_OFF' : 'OPEN';
}

/** Sum of the open entries of one feeder. */
export function balanceOf(entries: readonly LedgerEntry[], feederId: FeederId, nowMs: number): number {
  let sum = 0;
  for (const e of entries) {
    if (e.feederId === feederId && entryState(e, nowMs) === 'OPEN') sum += e.minutes;
  }
  return sum;
}

/** When the earliest open entry of the feeder expires, if any. */
export function nextExpiryMs(entries: readonly LedgerEntry[], feederId: FeederId, nowMs: number): number | undefined {
  let best: number | undefined;
  for (const e of entries) {
    if (e.feederId !== feederId || entryState(e, nowMs) !== 'OPEN') continue;
    if (best === undefined || e.expiresAtMs < best) best = e.expiresAtMs;
  }
  return best;
}

/** Minutes written off so far (expired and not waived) for one feeder. */
export function writtenOffMinutes(entries: readonly LedgerEntry[], feederId: FeederId, nowMs: number): number {
  let sum = 0;
  for (const e of entries) {
    if (e.feederId === feederId && entryState(e, nowMs) === 'WRITTEN_OFF') sum += e.minutes;
  }
  return sum;
}

export interface TransferSuggestion {
  /** The feeder that received extra supply (negative balance) and can give time back. */
  fromFeederId: FeederId;
  /** The feeder that is owed supply (positive balance). */
  toFeederId: FeederId;
  minutes: number;
}

/**
 * Advice only: which feeder could give time back to which, largest first. The operator
 * decides whether and when to act; supply must also really be available.
 */
export function suggestTransfers(balances: Readonly<Record<FeederId, number>>): TransferSuggestion[] {
  const owed = Object.entries(balances).filter(([, m]) => m > 0).map(([id, m]) => ({ id, m }));
  const surplus = Object.entries(balances).filter(([, m]) => m < 0).map(([id, m]) => ({ id, m: -m }));
  owed.sort((a, b) => b.m - a.m || a.id.localeCompare(b.id));
  surplus.sort((a, b) => b.m - a.m || a.id.localeCompare(b.id));
  const out: TransferSuggestion[] = [];
  for (const o of owed) {
    for (const s of surplus) {
      if (o.m <= 0) break;
      if (s.m <= 0) continue;
      const minutes = Math.min(o.m, s.m);
      out.push({ fromFeederId: s.id, toFeederId: o.id, minutes });
      o.m -= minutes;
      s.m -= minutes;
    }
  }
  return out.sort((a, b) => b.minutes - a.minutes);
}
