"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { FaultLinemanCard } from "@/components/FaultLinemanCard";
import { FeederCard } from "@/components/FeederCard";
import { MapView } from "@/components/map/MapView";
import { useLanguage } from "@/hooks/useLanguage";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useNow } from "@/hooks/useNow";
import { useSubstation } from "@/hooks/useSubstation";
import { projectedStartTime, resolveBlockForTime } from "@/lib/schedule-engine";
import type { Coord, FeederId } from "@/lib/types";
import { getEffectiveStatuses, getQueueOrder } from "@/store/substationStore";
import {
  addFeeder,
  getServerWatchlist,
  getWatchlist,
  removeFeeder,
  subscribeWatchlist,
} from "@/store/watchlistStore";
import { PinTools, resolveMapTap, type Offer } from "./PinTools";

export function MyFeedersScreen() {
  const { lang, t } = useLanguage();
  const { formatTime } = useFormatTime();
  const snapshot = useSubstation();
  const nowMs = useNow();
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlist, getServerWatchlist);
  const [notice, setNotice] = useState<string | null>(null);
  const [mapOffer, setMapOffer] = useState<Offer | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ feederId: FeederId; seq: number } | null>(null);
  const mapSectionRef = useRef<HTMLElement>(null);

  const feeders = useMemo(() => Object.values(snapshot.state.feeders), [snapshot.state.feeders]);

  const nameOf = (id: FeederId): string => snapshot.state.feeders[id]?.name[lang] ?? id;

  function add(feederId: FeederId) {
    const { alreadyPresent } = addFeeder(feederId);
    setNotice(
      t(alreadyPresent ? "watchlist.alreadySaved" : "watchlist.added", { feeder: nameOf(feederId) }),
    );
    setMapOffer(null);
  }

  function handleMapTap(coord: Coord) {
    const hit = resolveMapTap(coord, feeders);
    if (!hit) return;
    // Tapping inside a zone pins it at once. Only a nearest-line guess asks first.
    if (hit.exact) {
      add(hit.feederId);
      return;
    }
    setMapOffer({
      feederId: hit.feederId,
      message: t("pin.map.nearest", { feeder: nameOf(hit.feederId) }),
    });
  }

  function zoomTo(feederId: FeederId) {
    setFocusRequest((prev) => ({ feederId, seq: (prev?.seq ?? 0) + 1 }));
    mapSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Saved feeders in Queue_Order so the soonest turn comes first.
  const saved = useMemo(() => {
    if (nowMs === null) return null;
    const statuses = getEffectiveStatuses(snapshot, nowMs);
    const order = getQueueOrder(snapshot, nowMs);
    const activeEndMs = resolveBlockForTime(nowMs).endMs;
    return order.flatMap((id, i) => {
      const feeder = snapshot.state.feeders[id];
      if (!feeder || !watchlist.includes(id)) return [];
      return [
        {
          feeder,
          status: statuses[id],
          queuePosition: i + 1,
          activeEndMs,
          nextStartMs: projectedStartTime(id, snapshot.state.rotation, nowMs),
          compensation: snapshot.state.compensation[id],
          fault: snapshot.state.faults.find((f) => f.feederId === id && !f.resolved),
        },
      ];
    });
  }, [snapshot, nowMs, watchlist]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold">{t("page.myFeeders.title")}</h1>
        <p className="mt-1 text-lg text-muted">{t("page.myFeeders.subtitle")}</p>
      </header>

      {notice && (
        <p role="status" className="rounded-lg border-2 border-border bg-surface p-3 text-lg">
          {notice}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5 xl:items-start">
      <div className="min-w-0 space-y-6 xl:col-span-3">
      {watchlist.length === 0 ? (
        <section className="rounded-xl border-2 border-border bg-surface p-4">
          <h2 className="text-2xl font-bold">{t("watchlist.empty.title")}</h2>
          <p className="mt-2 text-lg">{t("watchlist.empty.help")}</p>
          <ul className="mt-3 space-y-2 text-lg">
            <li>{t("myFeeders.instructions.map")}</li>
            <li>{t("myFeeders.instructions.location")}</li>
            <li>{t("myFeeders.instructions.search")}</li>
          </ul>
        </section>
      ) : (
        <section aria-labelledby="saved-heading" className="space-y-3">
          <h2 id="saved-heading" className="text-2xl font-bold">
            {t("myFeeders.savedHeading")}
          </h2>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(saved ?? []).map((s) => (
              <li key={s.feeder.id} className="min-w-0 space-y-2">
                <FeederCard
                  feeder={s.feeder}
                  status={s.status}
                  nowMs={nowMs}
                  queuePosition={s.queuePosition}
                  activeEndMs={s.activeEndMs}
                  nextStartMs={s.nextStartMs}
                  compensation={s.compensation}
                  onPin={add}
                  onZoom={zoomTo}
                />
                <p data-testid="next-turn" className="text-base">
                  {t("myFeeders.nextTurn")}: {formatTime(s.nextStartMs)}
                </p>
                {s.status === "FAULT" && s.fault && (
                  <FaultLinemanCard feeder={s.feeder} fault={s.fault} compensation={s.compensation} />
                )}
                <button
                  type="button"
                  aria-label={t("myFeeders.remove.aria", { feeder: s.feeder.name[lang] })}
                  className="min-h-12 min-w-12 rounded-lg border-2 border-border px-4 py-2 text-lg font-semibold"
                  onClick={() => removeFeeder(s.feeder.id)}
                >
                  {t("watchlist.remove")}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <PinTools
        feeders={feeders}
        onAdd={add}
        mapOffer={mapOffer}
        onDismissMapOffer={() => setMapOffer(null)}
      />

      </div>

      <section
        ref={mapSectionRef}
        aria-labelledby="map-heading"
        className="min-w-0 scroll-mt-4 space-y-2 xl:sticky xl:top-4 xl:col-span-2"
      >
        <h2 id="map-heading" className="text-2xl font-bold">
          {t("map.title")}
        </h2>
        <p className="text-lg text-muted">{t("pin.map.hint")}</p>
        <MapView
          className="h-96 w-full xl:h-[32rem]"
          focusRequest={focusRequest}
          onPin={add}
          onMapTap={handleMapTap}
        />
      </section>
      </div>
    </div>
  );
}
