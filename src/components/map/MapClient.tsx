"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createLeafletContext, LeafletContext, type LeafletContextInterface } from "@react-leaflet/core";
import { Marker, Polygon, Polyline, Popup, TileLayer, Tooltip, useMapEvents } from "react-leaflet";
import type {
  FitBoundsOptions,
  LatLngBoundsExpression,
  LatLngExpression,
  LeafletEvent,
  Path,
} from "leaflet";
import { useLanguage } from "@/hooks/useLanguage";
import { identifyFeeder, substationBounds, zoneBounds } from "@/lib/geo";
import type { Coord, FeederId, FeederStatus } from "@/lib/types";
import { tileSource } from "@/lib/tile-source";
import { usePreferences } from "@/store/preferencesStore";
import { YouMarker } from "./YouMarker";
import { FeederPopupBody } from "./FeederPopupBody";
import type { MapFeederItem, MapHandle, MapProps } from "./types";


// Monochrome pin: an ink dot with a page-colored ring (styled in globals.css).
const MARKER_ICON = L.divIcon({
  className: "agrogrid-pin",
  html: "<span></span>",
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  popupAnchor: [0, -10],
});
const STATUS_CLASS: Record<FeederStatus, string> = {
  ACTIVE: "agrogrid-status-active",
  QUEUED: "agrogrid-status-queued",
  FAULT: "agrogrid-status-fault",
  COMPENSATION: "agrogrid-status-compensation",
};

/** Text glyph per status, shown next to the status word (never color alone). */
const STATUS_GLYPH: Record<FeederStatus, string> = {
  ACTIVE: "●",
  QUEUED: "○",
  FAULT: "!",
  COMPENSATION: "◐",
};

const HOVER_CLASS = "agrogrid-hover";

/** Hover or press highlight applied straight to the SVG path, so it needs no re-render. */
const hoverHandlers = {
  mouseover: (e: LeafletEvent) => (e.target as Path).getElement()?.classList.add(HOVER_CLASS),
  mouseout: (e: LeafletEvent) => (e.target as Path).getElement()?.classList.remove(HOVER_CLASS),
};

const DEFAULT_CENTER: LatLngExpression = [31.1, 75.3];

/** GeoJSON [lng, lat] to Leaflet [lat, lng]. */
function toLatLng(c: Coord): [number, number] {
  return [c[1], c[0]];
}

function ringCentroid(ring: number[][]): [number, number] {
  let lat = 0;
  let lng = 0;
  for (const p of ring) {
    lng += p[0];
    lat += p[1];
  }
  const n = Math.max(ring.length, 1);
  return [lat / n, lng / n];
}

function computeBounds(items: MapFeederItem[]): LatLngBoundsExpression | undefined {
  return substationBounds(items.map(({ feeder }) => feeder));
}

function MapTapHandler({
  onMapTap,
  onInteract,
}: {
  onMapTap?: (coord: Coord) => void;
  onInteract: () => void;
}) {
  useMapEvents({
    click(e) {
      onInteract();
      onMapTap?.([e.latlng.lng, e.latlng.lat]);
    },
    dragstart: onInteract,
    zoomstart: onInteract,
  });
  return null;
}

function FeederListFallback({
  items,
  watchlistIds,
  onPin,
  onFeederTap,
  onDetails,
}: Pick<MapProps, "items" | "watchlistIds" | "onPin" | "onFeederTap" | "onDetails">) {
  const { lang, t } = useLanguage();
  return (
    <div role="region" aria-label={t("map.listView")} className="space-y-3">
      <p role="status" className="rounded-lg border border-foreground p-3 text-lg font-semibold text-foreground">
        {t("map.tilesFailed")}
      </p>
      <ul className="space-y-3">
        {items.map((item) => (
          <li
            key={item.feeder.id}
            className="rounded-xl border border-border bg-surface p-3"
            onClick={() => onFeederTap?.(item.feeder.id)}
            aria-label={item.feeder.name[lang]}
          >
            <FeederPopupBody item={item} saved={watchlistIds?.has(item.feeder.id) ?? false} onPin={onPin} onDetails={onDetails} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Leaflet map of feeder boundaries, lines and markers on OpenStreetMap tiles.
 * Must be loaded client-only (see MapView): Leaflet touches `window`.
 */
export default function MapClient({
  items,
  watchlistIds,
  onReady,
  selectedFeederId,
  highlightedFeederId,
  onPin,
  onFeederTap,
  onDetails,
  onMapTap,
  onZoomToFeeder,
  focusRequest = null,
  youPosition: youPositionProp = null,
  onInteract,
  className = "h-96 w-full",
}: MapProps) {
  const { lang, t } = useLanguage();
  const { theme } = usePreferences();
  const tiles = useMemo(() => tileSource(theme, process.env.NEXT_PUBLIC_CARTO_KEY), [theme]);
  const [tilesFailed, setTilesFailed] = useState(false);
  const handleRef = useRef<MapHandle | null>(null);
  const bounds = useMemo(() => computeBounds(items), [items]);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const fitFeeder = useCallback((feederId: FeederId): void => {
    const feeder = itemsRef.current.find((i) => i.feeder.id === feederId)?.feeder;
    const b = feeder ? zoneBounds(feeder) : undefined;
    if (b) handleRef.current?.fitBounds(b);
  }, []);

  // Fit to the selected feeder's zone when the selection (or a focus request) changes.
  // The first run only fits when something is already selected: the map opens on all feeders.
  const focusedOnce = useRef(false);
  useEffect(() => {
    const target = focusRequest?.feederId ?? selectedFeederId ?? null;
    if (target) {
      fitFeeder(target);
    } else if (focusedOnce.current) {
      handleRef.current?.fitBounds();
    }
    focusedOnce.current = true;
  }, [selectedFeederId, focusRequest, fitFeeder]);

  const zoomToFeeder = useCallback(
    (feederId: FeederId) => {
      fitFeeder(feederId);
      onZoomToFeeder?.(feederId);
    },
    [fitFeeder, onZoomToFeeder],
  );
  const onReadyRef = useRef(onReady);
  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);
  const handleReady = useCallback((handle: MapHandle | null) => {
    handleRef.current = handle;
    onReadyRef.current?.(handle);
  }, []);
  const onInteractRef = useRef(onInteract);
  useEffect(() => {
    onInteractRef.current = onInteract;
  }, [onInteract]);
  const interact = useCallback(() => {
    onInteractRef.current?.();
  }, []);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
    },
    [],
  );
  const searchFeeders = useMemo(() => items.map((i) => i.feeder), [items]);

  const youPosition = youPositionProp;

  const identified = useMemo(() => {
    if (!youPosition || items.length === 0) return null;
    const hit = identifyFeeder(youPosition, searchFeeders);
    const item = items.find((i) => i.feeder.id === hit.feederId);
    return item ? { item, nearest: hit.kind === "nearest" } : null;
  }, [youPosition, items, searchFeeders]);

  const handleMapTap = useCallback(
    (coord: Coord) => {
      onMapTap?.(coord);
    },
    [onMapTap],
  );
  if (tilesFailed) {
    return (
      <div className="relative h-full space-y-3 overflow-y-auto p-3">
        <FeederListFallback items={items} watchlistIds={watchlistIds} onPin={onPin} onFeederTap={onFeederTap} onDetails={onDetails} />
      </div>
    );
  }

  const tap = (id: FeederId) => () => {
    interact();
    onFeederTap?.(id);
  };
  const identifiedId = identified?.item.feeder.id ?? null;

  return (
    <div className="relative isolate h-full w-full">
    <div
      className={`agrogrid-map isolate ${className}`}
      style={{ "--tile-filter": tiles.filter } as CSSProperties}
    >
      <SafeMapContainer bounds={bounds} ariaLabel={t("map.title")} onReady={handleReady}>
        <TileLayer
          key={tiles.url}
          url={tiles.url}
          subdomains={tiles.subdomains.length > 0 ? tiles.subdomains : "abc"}
          className="agrogrid-tiles"
          eventHandlers={{ tileerror: () => setTilesFailed(true) }}
        />
        <MapTapHandler onMapTap={handleMapTap} onInteract={interact} />
        {youPosition && <YouMarker position={youPosition} />}
        {items.map((item) => {
          const { feeder } = item;
          const statusClass = STATUS_CLASS[item.status];
          const glyph = STATUS_GLYPH[item.status];
          const saved = watchlistIds?.has(feeder.id) ?? false;
          const selected = selectedFeederId === feeder.id;
          const highlighted =
            highlightedFeederId === feeder.id || identifiedId === feeder.id;
          const emphasis =
            (saved ? " agrogrid-saved" : "") +
            (selected ? " agrogrid-selected" : "") +
            (highlighted ? " agrogrid-highlight" : "");
          const strong = saved || selected || highlighted;
          const ring = feeder.boundary.coordinates[0] ?? [];
          const marker = ring.length > 0 ? ringCentroid(ring) : DEFAULT_CENTER;
          const popup = (
            <Popup maxWidth={280} keepInView autoPanPaddingTopLeft={[16, 96]} autoPanPaddingBottomRight={[16, 16]}>
              <FeederPopupBody item={item} saved={saved} onPin={onPin} onZoom={zoomToFeeder} onDetails={onDetails} />
            </Popup>
          );
          return (
            <FeederLayers key={feeder.id}>
              <Polygon
                positions={feeder.boundary.coordinates.map((r) => r.map((p) => toLatLng(p as Coord)))}
                pathOptions={{
                  className: `agrogrid-zone ${statusClass}${emphasis}`,
                  weight: strong ? 5 : 2,
                  dashArray: strong ? undefined : "6 4",
                  fillOpacity: strong ? 0.35 : 0.18,
                  bubblingMouseEvents: false,
                }}
                eventHandlers={{ click: tap(feeder.id), ...hoverHandlers }}
              >
                <Tooltip permanent direction="center" className={`agrogrid-zone-label ${statusClass}`}>
                  <span className="agrogrid-zone-label-name">{feeder.name[lang]}</span>
                  <span className="agrogrid-zone-label-status">
                    <span aria-hidden="true" className="inline-flex">
                      {glyph}
                    </span>
                    {t(`status.${item.status}`)}
                  </span>
                </Tooltip>
                {popup}
              </Polygon>
              <Polyline
                positions={feeder.line.coordinates.map((p) => toLatLng(p as Coord))}
                pathOptions={{
                  className: `agrogrid-line ${statusClass}${emphasis}`,
                  weight: strong ? 6 : 4,
                  bubblingMouseEvents: false,
                }}
                eventHandlers={{ click: tap(feeder.id) }}
              >
                {popup}
              </Polyline>
              <Marker
                position={marker as LatLngExpression}
                icon={MARKER_ICON}
                bubblingMouseEvents={false}
                eventHandlers={{ click: tap(feeder.id) }}
              >
                {popup}
              </Marker>
            </FeederLayers>
          );
        })}
      </SafeMapContainer>
    </div>
    </div>
  );
}

function FeederLayers({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

const BOUNDS_OPTIONS: FitBoundsOptions = { padding: [24, 24] };

/**
 * Replacement for react-leaflet's MapContainer.
 *
 * MapContainer creates its map once in a ref callback but removes it in an
 * effect cleanup. React re-runs effects without remounting (Strict Mode, and
 * the <Activity> boundaries that Cache Components use to keep routes alive),
 * so after a cleanup it kept handing children a removed map. That caused
 * "Map container is being reused", "_targets of null" and "appendChild of
 * undefined" errors. Here every effect run gets a fresh DOM node and map, and
 * the cleanup removes both.
 */
function SafeMapContainer({
  bounds,
  ariaLabel,
  onReady,
  children,
}: {
  bounds: LatLngBoundsExpression | undefined;
  ariaLabel: string;
  onReady?: (handle: MapHandle | null) => void;
  children: ReactNode;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const boundsRef = useRef(bounds);
  const onReadyRef = useRef(onReady);
  const [context, setContext] = useState<LeafletContextInterface | null>(null);

  useEffect(() => {
    boundsRef.current = bounds;
    onReadyRef.current = onReady;
  }, [bounds, onReady]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const node = document.createElement("div");
    node.style.height = "100%";
    node.style.width = "100%";
    host.appendChild(node);
    // Zoom and attribution are rendered as app chrome, not Leaflet controls.
    const map = L.map(node, { scrollWheelZoom: true, zoomControl: false, attributionControl: false });
    const initialBounds = boundsRef.current;
    if (initialBounds) map.fitBounds(initialBounds, BOUNDS_OPTIONS);
    else map.setView(DEFAULT_CENTER, 10);
    const handle: MapHandle = {
      zoomIn: () => void map.zoomIn(),
      zoomOut: () => void map.zoomOut(),
      flyTo: (coord, zoom) => void map.flyTo(toLatLng(coord), zoom ?? map.getZoom()),
      fitBounds: (b) => {
        const target = b ?? boundsRef.current;
        if (target) map.fitBounds(target, BOUNDS_OPTIONS);
      },
    };
    // Syncing React with an external system (the Leaflet map) is the intended use of this effect.
    // Keep tiles in step when the container is resized after mount.
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => map.invalidateSize());
    resizeObserver?.observe(host);
    setContext(createLeafletContext(map));
    onReadyRef.current?.(handle);
    return () => {
      resizeObserver?.disconnect();
      onReadyRef.current?.(null);
      setContext(null);
      map.remove();
      node.remove();
    };
  }, []);

  return (
    <div ref={hostRef} role="region" aria-label={ariaLabel} className="h-full w-full">
      {context ? <LeafletContext value={context}>{children}</LeafletContext> : null}
    </div>
  );
}





