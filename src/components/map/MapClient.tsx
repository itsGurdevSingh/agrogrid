"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createLeafletContext, LeafletContext, type LeafletContextInterface } from "@react-leaflet/core";
import { Marker, Polygon, Polyline, Popup, TileLayer, useMapEvents } from "react-leaflet";
import type { FitBoundsOptions, LatLngBoundsExpression, LatLngExpression } from "leaflet";
import { useLanguage } from "@/hooks/useLanguage";
import type { Coord, FeederId, FeederStatus } from "@/lib/types";
import { FeederPopupBody } from "./FeederPopupBody";
import type { MapFeederItem, MapProps } from "./types";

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
const STATUS_COLOR: Record<FeederStatus, string> = {
  ACTIVE: "#4ade80",
  QUEUED: "#93c5fd",
  FAULT: "#ff6b6b",
  COMPENSATION: "#e879f9",
};

const OSM_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTRIBUTION = "&copy; OpenStreetMap contributors";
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
  let s = Infinity;
  let w = Infinity;
  let n = -Infinity;
  let e = -Infinity;
  for (const { feeder } of items) {
    for (const ring of feeder.boundary.coordinates) {
      for (const p of ring) {
        w = Math.min(w, p[0]);
        e = Math.max(e, p[0]);
        s = Math.min(s, p[1]);
        n = Math.max(n, p[1]);
      }
    }
  }
  return Number.isFinite(s) ? [[s, w], [n, e]] : undefined;
}

function MapTapHandler({ onMapTap }: { onMapTap?: (coord: Coord) => void }) {
  useMapEvents({
    click(e) {
      onMapTap?.([e.latlng.lng, e.latlng.lat]);
    },
  });
  return null;
}

function FeederListFallback({
  items,
  watchlistIds,
  onPin,
  onFeederTap,
}: Pick<MapProps, "items" | "watchlistIds" | "onPin" | "onFeederTap">) {
  const { lang, t } = useLanguage();
  return (
    <div role="region" aria-label={t("map.listView")} className="space-y-3">
      <p role="status" className="rounded-lg border-2 border-danger p-3 text-lg font-semibold text-danger">
        {t("map.tilesFailed")}
      </p>
      <ul className="space-y-3">
        {items.map((item) => (
          <li
            key={item.feeder.id}
            className="rounded-xl border-2 border-border bg-surface p-3"
            onClick={() => onFeederTap?.(item.feeder.id)}
            aria-label={item.feeder.name[lang]}
          >
            <FeederPopupBody item={item} saved={watchlistIds?.has(item.feeder.id) ?? false} onPin={onPin} />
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
  onPin,
  onFeederTap,
  onMapTap,
  className = "h-96 w-full",
}: MapProps) {
  const { t } = useLanguage();
  const [tilesFailed, setTilesFailed] = useState(false);
  const bounds = useMemo(() => computeBounds(items), [items]);

  if (tilesFailed) {
    return (
      <FeederListFallback items={items} watchlistIds={watchlistIds} onPin={onPin} onFeederTap={onFeederTap} />
    );
  }

  const tap = (id: FeederId) => () => onFeederTap?.(id);

  return (
    <div className={`agrogrid-map overflow-hidden rounded-xl border-2 border-border ${className}`}>
      <SafeMapContainer bounds={bounds} ariaLabel={t("map.title")}>
        <TileLayer
          url={OSM_URL}
          attribution={OSM_ATTRIBUTION}
          className="agrogrid-tiles"
          eventHandlers={{ tileerror: () => setTilesFailed(true) }}
        />
        <MapTapHandler onMapTap={onMapTap} />
        {items.map((item) => {
          const { feeder } = item;
          const color = STATUS_COLOR[item.status];
          const saved = watchlistIds?.has(feeder.id) ?? false;
          const ring = feeder.boundary.coordinates[0] ?? [];
          const marker = ring.length > 0 ? ringCentroid(ring) : DEFAULT_CENTER;
          const popup = (
            <Popup>
              <FeederPopupBody item={item} saved={saved} onPin={onPin} />
            </Popup>
          );
          return (
            <FeederLayers key={feeder.id}>
              <Polygon
                positions={feeder.boundary.coordinates.map((r) => r.map((p) => toLatLng(p as Coord)))}
                pathOptions={{
                  color: saved ? "#ffd23f" : color,
                  weight: saved ? 5 : 2,
                  dashArray: saved ? undefined : "6 4",
                  fillColor: color,
                  fillOpacity: saved ? 0.35 : 0.18,
                  bubblingMouseEvents: false,
                }}
                eventHandlers={{ click: tap(feeder.id) }}
              >
                {popup}
              </Polygon>
              <Polyline
                positions={feeder.line.coordinates.map((p) => toLatLng(p as Coord))}
                pathOptions={{ color, weight: saved ? 6 : 4, bubblingMouseEvents: false }}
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
  children,
}: {
  bounds: LatLngBoundsExpression | undefined;
  ariaLabel: string;
  children: ReactNode;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const boundsRef = useRef(bounds);
  const [context, setContext] = useState<LeafletContextInterface | null>(null);

  useEffect(() => {
    boundsRef.current = bounds;
  }, [bounds]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const node = document.createElement("div");
    node.style.height = "100%";
    node.style.width = "100%";
    host.appendChild(node);
    const map = L.map(node, { scrollWheelZoom: true });
    const initialBounds = boundsRef.current;
    if (initialBounds) map.fitBounds(initialBounds, BOUNDS_OPTIONS);
    else map.setView(DEFAULT_CENTER, 10);
    // Syncing React with an external system (the Leaflet map) is the intended use of this effect.
    setContext(createLeafletContext(map));
    return () => {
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