import { DEFAULT_SUBSTATION_ID } from './seed';

const LEGACY_FEEDER_IDS: ReadonlySet<string> = new Set(['F1', 'F2', 'F3', 'F4']);

/**
 * Maps a legacy unprefixed feeder id ("F1".."F4") to its default-substation
 * namespaced id. Any other string is returned unchanged. Pure and total.
 */
export function migrateLegacyFeederId(id: string): string {
  return LEGACY_FEEDER_IDS.has(id) ? `${DEFAULT_SUBSTATION_ID}-${id}` : id;
}
