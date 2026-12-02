/**
 * Pure alert helpers. No React, browser, clock or I/O dependencies.
 */
import type { FeederId } from './types';

export type AlertType = 'ACTIVE' | 'COMPENSATION' | 'FAULT' | 'SCHEDULE_CHANGE';

export interface AlertEvent {
  id: string;
  feederId: FeederId;
  type: AlertType;
  atMs: number;
  read: boolean;
}

export interface StateTransition {
  feederId: FeederId;
  kind: AlertType;
  atMs: number;
}

/** Maximum number of alerts retained in the notification center. */
export const MAX_ALERTS = 100;

/**
 * One unread AlertEvent per transition whose feeder is subscribed; transitions
 * for unsubscribed feeders produce nothing. Input order is preserved.
 */
export function deriveAlertEvents(
  transitions: readonly StateTransition[],
  subscriptions: ReadonlySet<FeederId>,
): AlertEvent[] {
  const out: AlertEvent[] = [];
  for (const tr of transitions) {
    if (!subscriptions.has(tr.feederId)) continue;
    out.push({
      id: `${tr.atMs}-${tr.feederId}-${tr.kind}`,
      feederId: tr.feederId,
      type: tr.kind,
      atMs: tr.atMs,
      read: false,
    });
  }
  return out;
}

/**
 * Appends incoming alerts to existing ones and keeps only the `maxKept` most
 * recent by atMs (ties: later-appended wins). Result is in chronological
 * (oldest to newest) order. Inputs are not mutated.
 */
export function appendAlerts(
  existing: readonly AlertEvent[],
  incoming: readonly AlertEvent[],
  maxKept: number = MAX_ALERTS,
): AlertEvent[] {
  const limit = Math.max(0, Math.floor(maxKept));
  const combined = [...existing, ...incoming]
    .map((alert, index) => ({ alert, index }))
    .sort((a, b) => a.alert.atMs - b.alert.atMs || a.index - b.index)
    .map((entry) => entry.alert);
  if (limit === 0) return [];
  return combined.length > limit ? combined.slice(combined.length - limit) : combined;
}

export function markAllRead(alerts: readonly AlertEvent[]): AlertEvent[] {
  return alerts.map((a) => (a.read ? a : { ...a, read: true }));
}

export function unreadCount(alerts: readonly AlertEvent[]): number {
  let n = 0;
  for (const a of alerts) if (!a.read) n++;
  return n;
}

/** Newest first. Stable for equal timestamps (later-listed first). */
export function sortedReverseChronological(alerts: readonly AlertEvent[]): AlertEvent[] {
  return alerts
    .map((alert, index) => ({ alert, index }))
    .sort((a, b) => b.alert.atMs - a.alert.atMs || b.index - a.index)
    .map((entry) => entry.alert);
}
