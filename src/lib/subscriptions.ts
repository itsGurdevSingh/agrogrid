/**
 * Pure Alert_Subscription helpers. No React, browser, clock or I/O dependencies.
 * Independent of the watchlist (Requirement 5.6).
 * Requirements: 5.2, 5.3, 5.6, 5.7
 */
import type { FeederId } from "./types";

/** Toggles membership of one feeder. Returns a new Set; input is not mutated. */
export function toggleSubscription(
  subs: Set<FeederId>,
  feederId: FeederId,
): Set<FeederId> {
  const next = new Set(subs);
  if (next.has(feederId)) {
    next.delete(feederId);
  } else {
    next.add(feederId);
  }
  return next;
}

/** Serializes to the localStorage format: JSON `{ "feederIds": [...] }`. */
export function serializeSubscriptions(subs: Set<FeederId>): string {
  return JSON.stringify({ feederIds: Array.from(subs) });
}

/**
 * Parses a stored string into a subscription set. Non-string entries are
 * dropped; if `knownFeederIds` is given, unknown ids are dropped too.
 * Null or malformed input yields an empty set. Never throws.
 */
export function deserializeSubscriptions(
  stored: string | null | undefined,
  knownFeederIds?: FeederId[],
): Set<FeederId> {
  const result = new Set<FeederId>();
  if (typeof stored !== "string") return result;
  try {
    const parsed: unknown = JSON.parse(stored);
    let entries: unknown = parsed;
    if (
      entries !== null &&
      typeof entries === "object" &&
      !Array.isArray(entries)
    ) {
      entries = (entries as { feederIds?: unknown }).feederIds;
    }
    if (!Array.isArray(entries)) return result;
    const known = knownFeederIds ? new Set<string>(knownFeederIds) : null;
    for (let i = 0; i < entries.length; i++) {
      const entry: unknown = entries[i];
      if (typeof entry === "string" && (known === null || known.has(entry))) {
        result.add(entry);
      }
    }
  } catch {
    return new Set<FeederId>();
  }
  return result;
}
