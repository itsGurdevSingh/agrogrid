/**
 * Pure feeder search. No React, browser, or I/O dependencies.
 */

import type { Feeder, FeederId } from './types';

function fold(s: string): string {
  return s.normalize('NFC').toLowerCase();
}

/**
 * Returns ids of feeders whose name, any landmark name (English or Punjabi),
 * or any transformer id contains the query as a case-insensitive substring.
 * Blank queries match nothing. Result order follows the input order.
 */
export function searchFeeders(query: string, feeders: Feeder[]): FeederId[] {
  const q = fold(query.trim());
  if (q === '') return [];

  const hit = (text: string): boolean => fold(text).includes(q);

  return feeders
    .filter(
      (f) =>
        hit(f.name.en) ||
        hit(f.name.pa) ||
        f.landmarks.some((l) => hit(l.name.en) || hit(l.name.pa)) ||
        f.transformers.some((t) => hit(t.id)),
    )
    .map((f) => f.id);
}
