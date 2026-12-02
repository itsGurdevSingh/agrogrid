"use client";

import L from "leaflet";
import { useMemo } from "react";
import { Marker } from "react-leaflet";
import { useLanguage } from "@/hooks/useLanguage";
import type { Coord } from "@/lib/types";

export interface YouMarkerProps {
  /** GeoJSON order [lng, lat]. */
  position: Coord;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * The farmer's position: a dot with a pulse and a "You" label. The pulse is a
 * static ring under prefers-reduced-motion (see globals.css). Import only from
 * client map code (MapClient is loaded with ssr:false).
 */
export function YouMarker({ position }: YouMarkerProps) {
  const { t } = useLanguage();
  const label = t("locate.you");
  const icon = useMemo(
    () =>
      L.divIcon({
        className: "agrogrid-you-marker",
        html:
          `<div class="agrogrid-you-wrap"><span class="agrogrid-you-pulse"></span>` +
          `<span class="agrogrid-you-dot"></span>` +
          `<span class="agrogrid-you-label">${escapeHtml(label)}</span></div>`,
        iconSize: [48, 48],
        iconAnchor: [24, 24],
      }),
    [label],
  );
  return (
    <Marker
      position={[position[1], position[0]]}
      icon={icon}
      title={label}
      keyboard={false}
      zIndexOffset={1000}
    />
  );
}
