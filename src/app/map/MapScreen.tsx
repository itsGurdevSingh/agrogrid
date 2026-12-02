"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { FeederDetailDrawer } from "@/components/dashboard/FeederDetailDrawer";
import { LocateCard } from "@/components/map/LocateCard";
import { MapControls } from "@/components/map/MapControls";
import { MapCredit } from "@/components/map/MapCredit";
import { MapSearch } from "@/components/map/MapSearch";
import { FeederStrip } from "@/components/map/FeederStrip";
import { MapView, useMapItems } from "@/components/map/MapView";
import type { MapHandle } from "@/components/map/types";
import { useLanguage } from "@/hooks/useLanguage";
import { useLocate } from "@/hooks/useLocate";
import { identifyFeeder, resolveMapTap, zoneBounds } from "@/lib/geo";
import type { SearchHit } from "@/lib/search";
import { tileSource } from "@/lib/tile-source";
import type { Coord, FeederId } from "@/lib/types";
import type { PlaceResult } from "@/services/nominatim";
import { usePreferences } from "@/store/preferencesStore";
import { addFeeder, getServerWatchlist, getWatchlist, subscribeWatchlist } from "@/store/watchlistStore";

const SEARCH_ZOOM = 15;
const PLACE_ZOOM = 14;
const LOCATE_ZOOM = 15;
const HIGHLIGHT_MS = 6000;
const NOTICE_MS = 6000;

/** A feeder offered to the farmer, awaiting confirmation. */
interface Offer {
  feederId: FeederId;
  message: string;
}

const BUTTON_CLASS =
  "min-h-12 min-w-12 rounded-lg border border-border bg-surface-2 px-4 py-2 text-base font-semibold text-foreground";

/**
 * Live Map screen: one contained map viewport with overlays (search, controls,
 * locate card, feeder strip, credit). Hosts every pinning path that used to live
 * on My Feeders: map tap, Locate Me, search and popup pin, with duplicate notices.
 */
export function MapScreen() {
  const { lang, t } = useLanguage();
  const { theme } = usePreferences();
  const items = useMapItems();
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlist, getServerWatchlist);
  const tiles = useMemo(() => tileSource(theme, process.env.NEXT_PUBLIC_CARTO_KEY), [theme]);

  const [handle, setHandle] = useState<MapHandle | null>(null);
  const [interactionCount, setInteractionCount] = useState(0);
  const [selectedId, setSelectedId] = useState<FeederId | null>(null);
  const [highlightId, setHighlightId] = useState<FeederId | null>(null);
  const [detailsId, setDetailsId] = useState<FeederId | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [simulatedPin, setSimulatedPin] = useState<Coord | null>(null);
  const [armed, setArmed] = useState(false);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const locate = useLocate();
  const { position: deviceFix, locate: requestLocate } = locate;
  const youPosition = simulatedPin ?? deviceFix;

  const feeders = useMemo(() => (items ?? []).map((i) => i.feeder), [items]);
  const savedIds = useMemo(() => new Set<string>(watchlist), [watchlist]);

  const nameOf = useCallback(
    (id: FeederId): string => feeders.find((f) => f.id === id)?.name[lang] ?? id,
    [feeders, lang],
  );

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(
    () => () => {
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (deviceFix) handle?.flyTo(deviceFix, LOCATE_ZOOM);
  }, [deviceFix, handle]);

  const interact = useCallback(() => setInteractionCount((n) => n + 1), []);

  const pin = useCallback(
    (feederId: FeederId) => {
      const { alreadyPresent } = addFeeder(feederId);
      setNotice(t(alreadyPresent ? "watchlist.alreadySaved" : "watchlist.added", { feeder: nameOf(feederId) }));
      setOffer(null);
    },
    [t, nameOf],
  );

  const handleMapTap = useCallback(
    (coord: Coord) => {
      if (armed) {
        setSimulatedPin(coord);
        setArmed(false);
        handle?.flyTo(coord, LOCATE_ZOOM);
        return;
      }
      const hit = resolveMapTap(coord, feeders);
      if (!hit) return;
      // Tapping inside a zone pins at once. A nearest-line guess asks first.
      if (hit.exact) {
        pin(hit.feederId);
        return;
      }
      setOffer({ feederId: hit.feederId, message: t("pin.map.nearest", { feeder: nameOf(hit.feederId) }) });
    },
    [armed, handle, feeders, pin, t, nameOf],
  );

  const handleLocate = useCallback(() => {
    interact();
    setArmed(false);
    setSimulatedPin(null);
    requestLocate();
  }, [interact, requestLocate]);

  const selectLocal = useCallback(
    (hit: SearchHit) => {
      interact();
      setHighlightId(hit.feederId);
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
      highlightTimer.current = setTimeout(() => setHighlightId(null), HIGHLIGHT_MS);
      if (hit.coord) {
        handle?.flyTo(hit.coord, SEARCH_ZOOM);
      } else {
        const feeder = feeders.find((f) => f.id === hit.feederId);
        const bounds = feeder ? zoneBounds(feeder) : undefined;
        if (bounds) handle?.fitBounds(bounds);
      }
      if (!savedIds.has(hit.feederId)) setOffer({ feederId: hit.feederId, message: nameOf(hit.feederId) });
    },
    [interact, handle, feeders, savedIds, nameOf],
  );

  const selectPlace = useCallback(
    (place: PlaceResult) => {
      interact();
      handle?.flyTo([place.lon, place.lat], PLACE_ZOOM);
    },
    [interact, handle],
  );

  const identified = useMemo(() => {
    if (!youPosition || !items || items.length === 0) return null;
    const hit = identifyFeeder(youPosition, feeders);
    const item = items.find((i) => i.feeder.id === hit.feederId);
    return item ? { item, nearest: hit.kind === "nearest" } : null;
  }, [youPosition, items, feeders]);

  return (
    <div className="relative isolate h-[calc(100vh-10.5rem)] overflow-hidden rounded-lg border border-border supports-[height:100dvh]:h-[calc(100dvh-10.5rem)] md:h-[calc(100vh-7.5rem)] md:supports-[height:100dvh]:h-[calc(100dvh-7.5rem)]">
      <h1 className="sr-only">{t("nav.map")}</h1>

      <MapView
        chrome={false}
        className="h-full w-full"
        selectedFeederId={selectedId}
        highlightedFeederId={highlightId}
        youPosition={youPosition}
        simulatePinArmed={armed}
        onReady={setHandle}
        onPin={pin}
        onMapTap={handleMapTap}
        onDetails={setDetailsId}
        onInteract={interact}
      />

      <MapSearch
        feeders={feeders}
        className="absolute left-4 right-20 top-4 z-(--z-map-chrome)"
        onSelectLocal={selectLocal}
        onSelectPlace={selectPlace}
      />

      <MapControls
        className="absolute right-4 top-4 z-(--z-map-chrome) lg:left-4 lg:right-auto lg:top-20"
        onZoomIn={() => handle?.zoomIn()}
        onZoomOut={() => handle?.zoomOut()}
        onLocate={handleLocate}
      />

      {(notice || offer) && (
        <div className="absolute left-4 right-20 top-[5rem] z-(--z-map-chrome) max-h-[calc(100dvh-14rem)] space-y-2 overflow-y-auto break-words lg:left-20 lg:right-auto lg:top-20 lg:max-w-md">
          {notice && (
            <p role="status" className="rounded-lg border border-border bg-surface p-3 text-base text-foreground">
              {notice}
            </p>
          )}
          {offer && (
            <div role="status" className="rounded-lg border border-border bg-surface p-3 text-base text-foreground">
              <p>{offer.message}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className={BUTTON_CLASS} onClick={() => pin(offer.feederId)}>
                  {t("pin.search.add", { feeder: nameOf(offer.feederId) })}
                </button>
                <button type="button" className={BUTTON_CLASS} onClick={() => setOffer(null)}>
                  {t("pin.dismiss")}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <LocateCard
        className="absolute bottom-[7.5rem] left-4 right-4 z-(--z-map-chrome) max-h-[calc(100dvh-16rem)] overflow-y-auto lg:bottom-12 lg:right-auto lg:max-w-md"
        locating={locate.status === "locating"}
        failed={locate.denied || locate.unavailable}
        armed={armed}
        result={identified}
        saved={identified ? savedIds.has(identified.item.feeder.id) : false}
        onSimulate={() => setArmed((a) => !a)}
        onPin={pin}
      />

      {items && (
        <FeederStrip
          items={items}
          handle={handle}
          selectedFeederId={selectedId}
          onSelect={(id) => {
            interact();
            setSelectedId(id);
          }}
        />
      )}

      <MapCredit
        collapsible={tiles.creditCollapsible}
        interactionCount={interactionCount}
        className="absolute bottom-2 left-4 z-(--z-map-chrome)"
      />

      <FeederDetailDrawer feederId={detailsId} onClose={() => setDetailsId(null)} />
    </div>
  );
}
