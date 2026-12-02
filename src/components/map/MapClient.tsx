"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { createLeafletContext, LeafletContext, type LeafletContextInterface } from "@react-leaflet/core";
import { Marker, Polygon, Polyline, Popup, TileLayer, Tooltip, useMapEvents } from "react-leaflet";
import {
  StatusActiveIcon,
  StatusCompensationIcon,
  StatusFaultIcon,
  StatusQueuedIcon,
  type IconProps,
} from "@/components/icons";
import type {
  FitBoundsOptions,
  LatLngBoundsExpression,
  LatLngExpression,
  LeafletEvent,
  LeafletMouseEvent,
  Path,
} from "leaflet";
import { useLanguage } from "@/hooks/useLanguage";
import { useLocate } from "@/hooks/useLocate";
import { identifyFeeder, zoneBounds } from "@/lib/geo";
import type { Coord, FeederId, FeederStatus } from "@/lib/types";
import { tileSource } from "@/lib/tile-source";
import { usePreferences } from "@/store/preferencesStore";
import { addFeeder } from "@/store/watchlistStore";
import { LocateCard } from "./LocateCard";
import { YouMarker } from "./YouMarker";
import { FeederPopupBody } from "./FeederPopupBody";
import { InfoButton } from "./InfoButton";
import { MapControls } from "./MapControls";
import type { SearchHit } from "@/lib/search";
import type { PlaceResult } from "@/services/nominatim";
import { MapSearch } from "./MapSearch";
import type { MapFeederItem, MapHandle, MapProps } from "./types";

const SEARCH_ZOOM = 15;
const PLACE_ZOOM = 14;
const LOCATE_ZOOM = 15;
const HIGHLIGHT_MS = 6000;

// Bundlers rewrite Leaflet's default icon paths, so the marker icon is built
// explicitly from static copies of Leaflet's images in /public/leaflet.
const MARKER_ICON = L.icon({
  iconUrl: "/leaflet/marker-icon.png",
  iconRetinaUrl: "/leaflet/marker-icon-2x.png",
  shadowUrl: "/leaflet/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});
const STATUS_CLASS: Record<FeederStatus, string> = {
  ACTIVE: "agrogrid-status-active",
  QUEUED: "agrogrid-status-queued",
  FAULT: "agrogrid-status-fault",
  COMPENSATION: "agrogrid-status-compensation",
};

const STATUS_ICON: Record<FeederStatus, ComponentType<IconProps>> = {
  ACTIVE: StatusActiveIcon,
  QUEUED: StatusQueuedIcon,
  FAULT: StatusFaultIcon,
  COMPENSATION: StatusCompensationIcon,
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
  if (items.length === 0) return undefined;
  const boundary = { ...items[0].feeder.boundary, coordinates: items.flatMap(({ feeder }) => feeder.boundary.coordinates) };
  return zoneBounds({ boundary });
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
  simulatePinArmed = false,
  onPin,
  onFeederTap,
  onDetails,
  onMapTap,
  onLocate,
  onZoomToFeeder,
  focusRequest = null,
  chrome = true,
  youPosition: youPositionProp = null,
  onInteract,
  className = "h-96 w-full",
}: MapProps) {
  const { lang, t } = useLanguage();
  const { theme } = usePreferences();
  const tiles = useMemo(() => tileSource(theme, process.env.NEXT_PUBLIC_CARTO_KEY), [theme]);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [interactionCount, setInteractionCount] = useState(0);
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
      setInteractionCount((n) => n + 1);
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
    setInteractionCount((n) => n + 1);
    onInteractRef.current?.();
  }, []);
  const [searchHighlightId, setSearchHighlightId] = useState<FeederId | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
    },
    [],
  );
  const searchFeeders = useMemo(() => items.map((i) => i.feeder), [items]);

  const selectLocal = useCallback(
    (hit: SearchHit) => {
      interact();
      setSearchHighlightId(hit.feederId);
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
      highlightTimer.current = setTimeout(() => setSearchHighlightId(null), HIGHLIGHT_MS);
      if (hit.coord) {
        handleRef.current?.flyTo(hit.coord, SEARCH_ZOOM);
        return;
      }
      const feeder = items.find((i) => i.feeder.id === hit.feederId)?.feeder;
      const b = feeder ? zoneBounds(feeder) : undefined;
      if (b) handleRef.current?.fitBounds(b);
    },
    [items, interact],
  );
  const selectPlace = useCallback(
    (place: PlaceResult) => {
      interact();
      handleRef.current?.flyTo([place.lon, place.lat], PLACE_ZOOM);
    },
    [interact],
  );

  // Locate Me and Simulate field pin. Position lives in component state only (Requirement 26.10).
  const locate = useLocate();
  const { position: deviceFix, locate: requestLocate } = locate;
  const [simulatedPin, setSimulatedPin] = useState<Coord | null>(null);
  const [armed, setArmed] = useState(false);
  // A simulated pin replaces the device marker until Locate Me is pressed again.
  const youPosition = chrome ? (simulatedPin ?? deviceFix) : youPositionProp;

  useEffect(() => {
    if (chrome && deviceFix) handleRef.current?.flyTo(deviceFix, LOCATE_ZOOM);
  }, [chrome, deviceFix]);

  const identified = useMemo(() => {
    if (!youPosition || items.length === 0) return null;
    const hit = identifyFeeder(youPosition, searchFeeders);
    const item = items.find((i) => i.feeder.id === hit.feederId);
    return item ? { item, nearest: hit.kind === "nearest" } : null;
  }, [youPosition, items, searchFeeders]);

  const handleLocate = useCallback(() => {
    interact();
    setArmed(false);
    setSimulatedPin(null);
    requestLocate();
    onLocate?.();
  }, [interact, requestLocate, onLocate]);

  const placeSimulatedPin = useCallback((coord: Coord) => {
    setSimulatedPin(coord);
    setArmed(false);
    handleRef.current?.flyTo(coord, LOCATE_ZOOM);
  }, []);

  const handleMapTap = useCallback(
    (coord: Coord) => {
      if (armed) placeSimulatedPin(coord);
      else onMapTap?.(coord);
    },
    [armed, placeSimulatedPin, onMapTap],
  );

  const pinIdentified = useCallback((feederId: FeederId) => {
    addFeeder(feederId);
  }, []);

  if (tilesFailed) {
    return (
      <div className={chrome ? "relative space-y-3" : "relative h-full space-y-3 overflow-y-auto p-3"}>
        <FeederListFallback items={items} watchlistIds={watchlistIds} onPin={onPin} onFeederTap={onFeederTap} onDetails={onDetails} />
        {chrome && <InfoButton interactionCount={interactionCount} />}
      </div>
    );
  }

  const tap = (id: FeederId) => (e?: LeafletMouseEvent) => {
    interact();
    // Zones cover the map, so an armed simulate tap on a shape still places the pin.
    if (e && (armed || (!chrome && simulatePinArmed))) {
      const coord: Coord = [e.latlng.lng, e.latlng.lat];
      if (chrome) placeSimulatedPin(coord);
      else onMapTap?.(coord);
      return;
    }
    onFeederTap?.(id);
  };
  const identifiedId = identified?.item.feeder.id ?? null;

  return (
    <div className={chrome ? "relative isolate" : "relative isolate h-full w-full"}>
    <div
      className={`agrogrid-map isolate ${simulatePinArmed || armed ? "agrogrid-map-armed" : ""} ${chrome ? "overflow-hidden rounded-xl border border-border" : ""} ${className}`}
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
          const StatusIcon = STATUS_ICON[item.status];
          const saved = watchlistIds?.has(feeder.id) ?? false;
          const selected = selectedFeederId === feeder.id;
          const highlighted =
            highlightedFeederId === feeder.id || searchHighlightId === feeder.id || identifiedId === feeder.id;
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
                      <StatusIcon size={16} />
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
    {chrome && (
      <>
    <MapControls
      className="absolute right-3 top-3 z-(--z-map-chrome)"
      onZoomIn={() => handleRef.current?.zoomIn()}
      onZoomOut={() => handleRef.current?.zoomOut()}
      onLocate={handleLocate}
    />
    <LocateCard
      className="absolute bottom-3 left-16 right-3 z-(--z-map-chrome) sm:right-auto sm:max-w-md"
      locating={locate.status === "locating"}
      failed={locate.denied || locate.unavailable}
      armed={armed}
      result={identified}
      saved={identified ? (watchlistIds?.has(identified.item.feeder.id) ?? false) : false}
      onSimulate={() => setArmed((a) => !a)}
      onPin={pinIdentified}
    />
    <MapSearch
      feeders={searchFeeders}
      className="absolute left-3 right-20 top-3 z-(--z-map-chrome)"
      onSelectLocal={selectLocal}
      onSelectPlace={selectPlace}
    />
    <InfoButton className="absolute bottom-3 left-3 z-(--z-map-chrome)" interactionCount={interactionCount} />
      </>
    )}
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
    setContext(createLeafletContext(map));
    onReadyRef.current?.(handle);
    return () => {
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