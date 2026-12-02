/**
 * Pure helpers for Nominatim place search (R25). No I/O, no clock access.
 */

export const NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search";
export const MIN_REQUEST_INTERVAL_MS = 1000;
export const MIN_RESULT_LIMIT = 1;
export const MAX_RESULT_LIMIT = 5;

/** Trim and lowercase the query text. */
export function normalizeQuery(text: string): string {
  return text.trim().toLowerCase();
}

/** Cache key for a query; idempotent because normalizeQuery is. */
export function cacheKey(text: string): string {
  return normalizeQuery(text);
}

/** Build the search URL with format=json, encoded q, and limit clamped to 1..5. */
export function buildNominatimUrl(text: string, limit: number = MAX_RESULT_LIMIT): string {
  const n = Number.isFinite(limit) ? Math.trunc(limit) : MAX_RESULT_LIMIT;
  const clamped = Math.min(MAX_RESULT_LIMIT, Math.max(MIN_RESULT_LIMIT, n));
  return `${NOMINATIM_SEARCH_URL}?format=json&q=${encodeURIComponent(text)}&limit=${clamped}`;
}

/**
 * Earliest time (ms) at which the next request may be sent. Never earlier
 * than nowMs; at least minIntervalMs after the previous request.
 */
export function nextAllowedTime(
  lastRequestMs: number | null,
  nowMs: number,
  minIntervalMs: number = MIN_REQUEST_INTERVAL_MS,
): number {
  if (lastRequestMs === null) return nowMs;
  return Math.max(nowMs, lastRequestMs + minIntervalMs);
}
