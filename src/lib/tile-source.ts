/**
 * Pure tile source selection for the map. No React or browser imports.
 * CARTO raster tiles are used when a key is set (keyless requests are
 * watermarked); otherwise OpenStreetMap tiles with a CSS grayscale filter.
 */

export type Theme = 'night' | 'day';

export interface TileSource {
  kind: 'carto' | 'osm';
  /** Leaflet URL template. For CARTO it includes ?key=<encoded key>. */
  url: string;
  /** Value for the `.agrogrid-tiles` CSS filter. 'none' for CARTO. */
  filter: string;
  /** Credit to show: both providers for CARTO, OpenStreetMap only for the fallback. */
  credit: 'osm-carto' | 'osm';
  /** CARTO credit never collapses; the OSM credit collapses into the Info_Button. */
  creditCollapsible: boolean;
  /** ['a','b','c'] for OSM; [] for CARTO (single host). */
  subdomains: string[];
}

export function tileSource(
  theme: Theme,
  cartoKey: string | undefined,
): TileSource {
  const key = typeof cartoKey === 'string' ? cartoKey.trim() : '';
  if (key !== '') {
    const style = theme === 'night' ? 'dark_all' : 'light_all';
    return {
      kind: 'carto',
      url: `https://basemaps.cartocdn.com/rastertiles/${style}/{z}/{x}/{y}.png?key=${encodeURIComponent(key)}`,
      filter: 'none',
      credit: 'osm-carto',
      creditCollapsible: false,
      subdomains: [],
    };
  }
  return {
    kind: 'osm',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    filter: theme === 'night' ? 'grayscale(1) invert(1)' : 'grayscale(1)',
    credit: 'osm',
    creditCollapsible: true,
    subdomains: ['a', 'b', 'c'],
  };
}
