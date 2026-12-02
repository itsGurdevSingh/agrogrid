/**
 * Substation matching and ranking (Requirement 45). Pure: no I/O, no clock.
 */

import type { Coord, DemoSubstation } from './types';

export interface RankedSubstation {
  substation: DemoSubstation;
  /** Present only when a reference position was supplied. */
  distanceKm?: number;
}

const EARTH_RADIUS_KM = 6371.0088;
const toRad = (deg: number): number => (deg * Math.PI) / 180;

/** Haversine great-circle distance in kilometres. Coords are [lng, lat]. */
export function distanceKm(a: Coord, b: Coord): number {
  const [lngA, latA] = a;
  const [lngB, latB] = b;
  const dLat = toRad(latB - latA);
  const dLng = toRad(lngB - lngA);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(latA)) * Math.cos(toRad(latB)) * Math.sin(dLng / 2) ** 2;
  const clamped = Math.min(1, Math.max(0, h));
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(clamped));
}

/**
 * Substations eligible for the given criteria, in input order.
 * A villageId match takes priority; otherwise the PIN_Code is matched.
 */
export function matchingSubstations(
  substations: readonly DemoSubstation[],
  criteria: { villageId?: string; pinCode?: string },
): DemoSubstation[] {
  const { villageId, pinCode } = criteria;
  if (villageId) {
    const byVillage = substations.filter((s) => s.villages.some((v) => v.id === villageId));
    if (byVillage.length > 0) return byVillage;
  }
  if (pinCode) {
    return substations.filter((s) => s.pinCodes.includes(pinCode));
  }
  return [];
}

/**
 * Nearest first when a reference position is given; otherwise the input
 * (Seed_Data) order with no distances. Ties keep input order.
 */
export function rankSubstations(
  substations: readonly DemoSubstation[],
  referencePosition: Coord | null,
): RankedSubstation[] {
  if (referencePosition === null) {
    return substations.map((substation) => ({ substation }));
  }
  return substations
    .map((substation, index) => ({
      substation,
      distanceKm: distanceKm(referencePosition, substation.coord),
      index,
    }))
    .sort((x, y) => x.distanceKm - y.distanceKm || x.index - y.index)
    .map(({ substation, distanceKm: d }) => ({ substation, distanceKm: d }));
}
