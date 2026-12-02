"use client";

import dynamic from "next/dynamic";
import { useMemo, useSyncExternalStore } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import { useSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { projectedStartTime } from "@/lib/schedule-engine";
import { getEffectiveStatuses, getQueueOrder } from "@/store/substationStore";
import { getServerWatchlist, getWatchlist, subscribeWatchlist } from "@/store/watchlistStore";
import type { MapFeederItem, MapProps } from "./types";

function MapLoading() {
  const { t } = useLanguage();
  return (
    <p role="status" className="p-4 text-lg text-muted">
      {t("map.loading")}
    </p>
  );
}

// ssr: false is only valid inside a Client Component (hence "use client" above).
const MapClient = dynamic(() => import("./MapClient"), { ssr: false, loading: () => <MapLoading /> });

export type MapViewProps = Omit<MapProps, "items" | "watchlistIds"> & {
  /** Override the highlighted feeders. Defaults to the saved watchlist. */
  watchlistIds?: ReadonlySet<string>;
};

/** Display items (status, queue position, projected start) from the shared state; null until the clock is ready. */
export function useMapItems(): MapFeederItem[] | null {
  const substationId = useSubstationId();
  const snapshot = useSubstation(substationId);
  const nowMs = useNow();

  return useMemo<MapFeederItem[] | null>(() => {
    if (nowMs === null) return null;
    const statuses = getEffectiveStatuses(snapshot, nowMs);
    const order = getQueueOrder(snapshot, nowMs);
    return order.flatMap((id, i) => {
      const feeder = snapshot.state.feeders[id];
      if (!feeder) return [];
      return [
        {
          feeder,
          status: statuses[id],
          queuePosition: i + 1,
          projectedStartMs: projectedStartTime(id, snapshot.state.rotation, nowMs),
        },
      ];
    });
  }, [snapshot, nowMs]);
}

/** Store-connected map: derives status, queue position and projected start from the shared state. */
export function MapView({ watchlistIds, ...rest }: MapViewProps) {
  const items = useMapItems();
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlist, getServerWatchlist);

  const saved = useMemo(
    () => watchlistIds ?? new Set<string>(watchlist),
    [watchlistIds, watchlist],
  );

  if (items === null) return <MapLoading />;
  return <MapClient items={items} watchlistIds={saved} {...rest} />;
}
