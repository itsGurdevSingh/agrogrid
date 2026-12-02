import type { Coord, Feeder, FeederId, FeederStatus } from "@/lib/types";

/** Display model for one feeder on the map. Built by the caller from store + engine. */
export interface MapFeederItem {
  feeder: Feeder;
  status: FeederStatus;
  /** 1-based position in Queue_Order. */
  queuePosition: number;
  /** Projected start of the feeder's power turn (epoch ms). */
  projectedStartMs: number;
}

export interface MapProps {
  items: MapFeederItem[];
  /** Feeders saved in My Feeders. They are drawn highlighted. */
  watchlistIds?: ReadonlySet<FeederId>;
  /** Called after the user confirms the pin action in a popup (or list row). */
  onPin?: (feederId: FeederId) => void;
  /** Called when a feeder boundary, line or marker is tapped. */
  onFeederTap?: (feederId: FeederId) => void;
  /** Called when the map is tapped outside any feeder shape. GeoJSON order [lng, lat]. */
  onMapTap?: (coord: Coord) => void;
  /** Tailwind classes for the map container (must give it a height). */
  className?: string;
}
