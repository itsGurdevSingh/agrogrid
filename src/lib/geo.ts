/**
 * Pure geometry helpers. Points are GeoJSON-ordered [longitude, latitude].
 * No React, browser, clock, or random dependencies.
 */

import type { Feeder, FeederId } from './types';

type Point = readonly [number, number];

const EARTH_RADIUS_M = 6_371_008.8;
const DEG_TO_RAD = Math.PI / 180;

function isOnSegment(p: Point, a: readonly number[], b: readonly number[]): boolean {
  const cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  if (cross !== 0) return false;
  return (
    p[0] >= Math.min(a[0], b[0]) &&
    p[0] <= Math.max(a[0], b[0]) &&
    p[1] >= Math.min(a[1], b[1]) &&
    p[1] <= Math.max(a[1], b[1])
  );
}

/** Ray-casting test against one linear ring. Boundary points count as inside. */
function pointInRing(p: Point, ring: readonly (readonly number[])[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (isOnSegment(p, a, b)) return true;
    if (a[1] > p[1] !== b[1] > p[1]) {
      const xAtY = ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0];
      if (p[0] < xAtY) inside = !inside;
    }
  }
  return inside;
}

/**
 * True when the point lies inside the polygon's outer ring (boundary included)
 * and not strictly inside any hole.
 */
export function pointInPolygon(point: [number, number], polygon: GeoJSON.Polygon): boolean {
  const [outer, ...holes] = polygon.coordinates;
  if (!outer || outer.length < 3) return false;
  if (!pointInRing(point, outer)) return false;
  for (const hole of holes) {
    if (hole.length < 3) continue;
    const onHoleEdge = hole.some((v, i) => isOnSegment(point, v, hole[(i + 1) % hole.length]));
    if (!onHoleEdge && pointInRing(point, hole)) return false;
  }
  return true;
}

/** Id of the first feeder whose boundary contains the point, or null. */
export function findFeederContainingPoint(
  point: [number, number],
  feeders: Feeder[],
): FeederId | null {
  for (const feeder of feeders) {
    if (pointInPolygon(point, feeder.boundary)) return feeder.id;
  }
  return null;
}

/** Distance in meters from p to segment ab, using a local equirectangular projection. */
function distanceToSegmentMeters(p: Point, a: readonly number[], b: readonly number[]): number {
  const cosLat = Math.cos(p[1] * DEG_TO_RAD);
  const project = (q: readonly number[]): [number, number] => [
    (q[0] - p[0]) * DEG_TO_RAD * cosLat * EARTH_RADIUS_M,
    (q[1] - p[1]) * DEG_TO_RAD * EARTH_RADIUS_M,
  ];
  const [ax, ay] = project(a);
  const [bx, by] = project(b);
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  // Point p is the origin in projected space.
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

function distanceToLineMeters(p: Point, line: GeoJSON.LineString): number {
  const c = line.coordinates;
  if (c.length === 0) return Infinity;
  if (c.length === 1) return distanceToSegmentMeters(p, c[0], c[0]);
  let min = Infinity;
  for (let i = 0; i < c.length - 1; i++) {
    min = Math.min(min, distanceToSegmentMeters(p, c[i], c[i + 1]));
  }
  return min;
}

/**
 * Feeder whose line is closest to the point, with the distance in meters.
 * Ties resolve to the earliest feeder in the input. Throws RangeError if
 * `feeders` is empty (callers always pass the four seeded feeders).
 */
export function nearestFeederByLine(
  point: [number, number],
  feeders: Feeder[],
): { feederId: FeederId; distanceMeters: number } {
  if (feeders.length === 0) {
    throw new RangeError('nearestFeederByLine requires at least one feeder');
  }
  let best = { feederId: feeders[0].id, distanceMeters: Infinity };
  for (const feeder of feeders) {
    const d = distanceToLineMeters(point, feeder.line);
    if (d < best.distanceMeters) best = { feederId: feeder.id, distanceMeters: d };
  }
  return best;
}

/**
 * Smallest axis-aligned box containing every coordinate of every boundary ring,
 * as [[south, west], [north, east]]. Returns undefined when there are no points.
 */
export function zoneBounds(
  feeder: Pick<Feeder, 'boundary'>,
): [[number, number], [number, number]] | undefined {
  let s = Infinity;
  let w = Infinity;
  let n = -Infinity;
  let e = -Infinity;
  for (const ring of feeder.boundary.coordinates) {
    for (const p of ring) {
      w = Math.min(w, p[0]);
      e = Math.max(e, p[0]);
      s = Math.min(s, p[1]);
      n = Math.max(n, p[1]);
    }
  }
  return Number.isFinite(s) ? [[s, w], [n, e]] : undefined;
}

/**
 * Union bounding box of `zoneBounds` over the given feeders, as
 * [[south, west], [north, east]]. Returns undefined when no feeder has points.
 */
export function substationBounds(
  feeders: readonly Pick<Feeder, 'boundary'>[],
): [[number, number], [number, number]] | undefined {
  let s = Infinity;
  let w = Infinity;
  let n = -Infinity;
  let e = -Infinity;
  for (const feeder of feeders) {
    const b = zoneBounds(feeder);
    if (!b) continue;
    s = Math.min(s, b[0][0]);
    w = Math.min(w, b[0][1]);
    n = Math.max(n, b[1][0]);
    e = Math.max(e, b[1][1]);
  }
  return Number.isFinite(s) ? [[s, w], [n, e]] : undefined;
}

/** Looks up the feeder for a map tap: containing feeder, else the nearest by line. */
export function resolveMapTap(
  coord: [number, number],
  feeders: Feeder[],
): { feederId: FeederId; exact: boolean } | null {
  if (feeders.length === 0) return null;
  const inside = findFeederContainingPoint(coord, feeders);
  if (inside !== null) return { feederId: inside, exact: true };
  return { feederId: nearestFeederByLine(coord, feeders).feederId, exact: false };
}

export type IdentifyFeederResult =
  | { kind: 'inside'; feederId: FeederId }
  | { kind: 'nearest'; feederId: FeederId; distanceMeters: number };

/**
 * Classifies a point: `inside` when a feeder boundary contains it, otherwise
 * `nearest` with the closest feeder line and its distance in meters.
 * Throws RangeError if `feeders` is empty and no boundary matches.
 */
export function identifyFeeder(
  point: [number, number],
  feeders: Feeder[],
): IdentifyFeederResult {
  const containing = findFeederContainingPoint(point, feeders);
  if (containing !== null) return { kind: 'inside', feederId: containing };
  const { feederId, distanceMeters } = nearestFeederByLine(point, feeders);
  return { kind: 'nearest', feederId, distanceMeters };
}
