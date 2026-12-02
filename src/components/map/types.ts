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

/** Imperative controls for the custom map chrome (zoom buttons, locate, zoom to feeder). */
export interface MapHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  /** Animate to a point. GeoJSON order [lng, lat]. Keeps the current zoom when `zoom` is omitted. */
  flyTo: (coord: Coord, zoom?: number) => void;
  /** Fit the view to `bounds` as [[south, west], [north, east]], or to all feeders when omitted. */
  fitBounds: (bounds?: [[number, number], [number, number]]) => void;
}

export interface MapProps {
  items: MapFeederItem[];
  /** Called with the handle once the map exists, and with null when it is removed. */
  onReady?: (handle: MapHandle | null) => void;
  /** Feeder shown as selected (heavier stroke). */
  selectedFeederId?: FeederId | null;
  /** Feeder highlighted temporarily, for example from a list row. */
  highlightedFeederId?: FeederId | null;
  /** The farmer's position (real or simulated). GeoJSON order [lng, lat]. */
  youPosition?: Coord | null;
  /** When true the next map tap places a simulated pin; the cursor becomes a crosshair. */
  simulatePinArmed?: boolean;
  /** Called when the user asks to zoom to a feeder. */
  onZoomToFeeder?: (feederId: FeederId) => void;
  /**
   * Asks the map to fit a feeder's zone. Change `seq` to repeat the request for
   * the same feeder, for example after the user panned away.
   */
  focusRequest?: { feederId: FeederId; seq: number } | null;
  /** Feeders saved in My Feeders. They are drawn highlighted. */
  watchlistIds?: ReadonlySet<FeederId>;
  /** Called after the user confirms the pin action in a popup (or list row). */
  onPin?: (feederId: FeederId) => void;
  /** Called when the Details button in a popup is pressed. The button is hidden without it. */
  onDetails?: (feederId: FeederId) => void;
  /** Called when a feeder boundary, line or marker is tapped. */
  onFeederTap?: (feederId: FeederId) => void;
  /** Called when the map is tapped outside any feeder shape. GeoJSON order [lng, lat]. */
  onMapTap?: (coord: Coord) => void;
  /** Called when the Locate Me control is pressed. */
  onLocate?: () => void;
  /**
   * When false the map renders without its built-in search, controls, locate card
   * and credit. The parent supplies them and drives `youPosition` and `simulatePinArmed`.
   * Defaults to true.
   */
  chrome?: boolean;
  /** Called on every map pan, zoom or tap (used to collapse the OSM credit). */
  onInteract?: () => void;
  /** Tailwind classes for the map container (must give it a height). */
  className?: string;
}
