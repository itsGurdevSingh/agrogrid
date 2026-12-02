/**
 * Pure watchlist helpers. No React, browser, clock or I/O dependencies.
 * Requirements: 4.8, 4.9, 4.10, 4.13, 4.14, 5.6
 */
import type { FeederId } from "./types";

/** Adds a feeder; idempotent. Never mutates the input. */
export function addToWatchlist(
  watchlist: FeederId[],
  feederId: FeederId,
): { watchlist: FeederId[]; alreadyPresent: boolean } {
  if (watchlist.includes(feederId)) {
    return { watchlist: [...watchlist], alreadyPresent: true };
  }
  return { watchlist: [...watchlist, feederId], alreadyPresent: false };
}

/** Removes a feeder if present. Never mutates the input. */
export function removeFromWatchlist(
  watchlist: FeederId[],
  feederId: FeederId,
): FeederId[] {
  return watchlist.filter((id) => id !== feederId);
}

/**
 * Keeps only entries that are strings present in the known set, preserving
 * order and dropping duplicates. Accepts a raw array or `{ feederIds: [...] }`.
 * Never throws.
 */
export function sanitizeWatchlist(
  raw: unknown,
  knownFeederIds: FeederId[],
): FeederId[] {
  try {
    const known = new Set<string>(knownFeederIds);
    let entries: unknown = raw;
    if (
      entries !== null &&
      typeof entries === "object" &&
      !Array.isArray(entries)
    ) {
      entries = (entries as { feederIds?: unknown }).feederIds;
    }
    if (!Array.isArray(entries)) return [];
    const result: FeederId[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < entries.length; i++) {
      const entry: unknown = entries[i];
      if (typeof entry === "string" && known.has(entry) && !seen.has(entry)) {
        seen.add(entry);
        result.push(entry);
      }
    }
    return result;
  } catch {
    return [];
  }
}

/** Serializes to the localStorage format: JSON `{ "feederIds": [...] }`. */
export function serializeWatchlist(watchlist: FeederId[]): string {
  return JSON.stringify({ feederIds: [...watchlist] });
}

/**
 * Parses a stored string and sanitizes it against known feeder ids.
 * Null, unparseable or malformed input yields an empty watchlist. Never throws.
 */
export function deserializeWatchlist(
  stored: string | null | undefined,
  knownFeederIds: FeederId[],
): FeederId[] {
  if (typeof stored !== "string") return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(stored);
  } catch {
    return [];
  }
  return sanitizeWatchlist(parsed, knownFeederIds);
}
