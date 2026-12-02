"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useMemo, useState } from "react";
import { MapContainer, Marker, Polygon, Polyline, Popup, TileLayer, useMapEvents } from "react-leaflet";
import type { LatLngBoundsExpression, LatLngExpression } from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import { useLanguage } from "@/hooks/useLanguage";
import type { Coord, FeederId, FeederStatus } from "@/lib/types";
import { FeederPopupBody } from "./FeederPopupBody";
import type { MapFeederItem, MapProps } from "./types";

// Bundlers rewrite Leaflet's icon paths, so the defaults must be set explicitly.
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x.src,
  iconUrl: markerIcon.src,
  shadowUrl: markerShadow.src,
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
      <MapContainer
        {...(bounds ? { bounds, boundsOptions: { padding: [24, 24] as [number, number] } } : { center: DEFAULT_CENTER, zoom: 10 })}
        className="h-full w-full"
        scrollWheelZoom
        aria-label={t("map.title")}
      >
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
                bubblingMouseEvents={false}
                eventHandlers={{ click: tap(feeder.id) }}
              >
                {popup}
              </Marker>
            </FeederLayers>
          );
        })}
      </MapContainer>
    </div>
  );
}

function FeederLayers({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
