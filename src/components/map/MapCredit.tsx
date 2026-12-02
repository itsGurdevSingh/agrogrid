"use client";

import { InfoButton } from "./InfoButton";

export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";
export const CARTO_ATTRIBUTIONS_URL = "https://carto.com/attributions";

export interface MapCreditProps {
  /** `source.creditCollapsible`: true for the OSM fallback, false for CARTO. */
  collapsible: boolean;
  /** Incremented on map pan, zoom or tap; collapses the OSM fallback credit. */
  interactionCount?: number;
  className?: string;
}

const LINK_CLASS = "inline-flex min-h-6 items-center underline";

/**
 * Map credit. CARTO tiles: a small, always visible "© OpenStreetMap © CARTO"
 * line with both parts linked. OSM fallback: the collapsing InfoButton. The
 * component has no tile-error state, so it stays mounted during tile fallback.
 */
export function MapCredit({ collapsible, interactionCount = 0, className = "" }: MapCreditProps) {
  if (collapsible) {
    return <InfoButton interactionCount={interactionCount} className={className} />;
  }
  return (
    <p
      data-testid="map-credit"
      className={`inline-flex items-center gap-2 rounded-md bg-background/90 px-2 py-1 text-xs text-muted ${className}`}
    >
      <a href={OSM_COPYRIGHT_URL} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
        © OpenStreetMap
      </a>
      <a href={CARTO_ATTRIBUTIONS_URL} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
        © CARTO
      </a>
    </p>
  );
}
