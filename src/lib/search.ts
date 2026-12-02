/**
 * Pure feeder search. No React, browser, or I/O dependencies.
 */

import type { Coord, DemoSubstation, Feeder, FeederId, LocalizedName } from './types';

export type SearchHit = {
  kind: 'feeder' | 'landmark' | 'transformer';
  feederId: FeederId;
  label: { en: string; pa: string };
  coord?: Coord;
};

/**
 * Returns one hit per matching Feeder name, Landmark name (English or Punjabi)
 * or Transformer id, case-insensitive substring. Landmarks and transformers
 * carry their coordinates. Blank queries match nothing. Order follows input:
 * for each feeder, the feeder hit, then landmarks, then transformers.
 */
export function searchItems(query: string, feeders: Feeder[]): SearchHit[] {
  const q = fold(query.trim());
  if (q === '') return [];

  const hit = (text: string): boolean => fold(text).includes(q);
  const hits: SearchHit[] = [];

  for (const f of feeders) {
    if (hit(f.name.en) || hit(f.name.pa)) {
      hits.push({ kind: 'feeder', feederId: f.id, label: { en: f.name.en, pa: f.name.pa } });
    }
    for (const l of f.landmarks) {
      if (hit(l.name.en) || hit(l.name.pa)) {
        hits.push({
          kind: 'landmark',
          feederId: f.id,
          label: { en: l.name.en, pa: l.name.pa },
          coord: l.coord,
        });
      }
    }
    for (const t of f.transformers) {
      if (hit(t.id)) {
        hits.push({
          kind: 'transformer',
          feederId: f.id,
          label: { en: t.id, pa: t.id },
          coord: t.coord,
        });
      }
    }
  }
  return hits;
}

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

export interface VillageHit {
  villageId: string;
  name: LocalizedName;
  pinCode: string;
  servingSubstationIds: string[];
}

/**
 * Returns one hit per distinct village id whose English or Punjabi name
 * contains the query (case-insensitive substring) in any substation.
 * servingSubstationIds lists every substation that lists the village, in
 * input order. Blank queries match nothing. Hits follow first-seen order.
 */
export function searchVillages(
  query: string,
  substations: readonly DemoSubstation[],
): VillageHit[] {
  const q = fold(query.trim());
  if (q === '') return [];

  const byId = new Map<string, VillageHit>();
  for (const s of substations) {
    for (const v of s.villages) {
      if (!fold(v.name.en).includes(q) && !fold(v.name.pa).includes(q)) continue;
      const existing = byId.get(v.id);
      if (existing) {
        if (!existing.servingSubstationIds.includes(s.id)) {
          existing.servingSubstationIds.push(s.id);
        }
      } else {
        byId.set(v.id, {
          villageId: v.id,
          name: { en: v.name.en, pa: v.name.pa },
          pinCode: v.pinCode,
          servingSubstationIds: [s.id],
        });
      }
    }
  }
  return [...byId.values()];
}
