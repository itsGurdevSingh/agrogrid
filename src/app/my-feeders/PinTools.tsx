"use client";

import { useMemo, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { findFeederContainingPoint, nearestFeederByLine } from "@/lib/geo";
import { searchFeeders } from "@/lib/search";
import type { Coord, Feeder, FeederId } from "@/lib/types";

/** A feeder the farmer is being offered, awaiting confirmation. */
export interface Offer {
  feederId: FeederId;
  /** Message shown above the confirm button. */
  message: string;
}

export interface PinToolsProps {
  feeders: Feeder[];
  /** Adds the feeder. The parent reports duplicates through its own notice. */
  onAdd: (feederId: FeederId) => void;
  /** Offer set by the map tap flow. */
  mapOffer: Offer | null;
  onDismissMapOffer: () => void;
}

type GeoResult =
  | { kind: "idle" }
  | { kind: "locating" }
  | { kind: "unavailable" }
  | { kind: "matched"; feederId: FeederId }
  | { kind: "no-match"; nearest: FeederId };

/** Looks up the feeder for a map tap: containing feeder, else the nearest by line. */
export function resolveMapTap(
  coord: Coord,
  feeders: Feeder[],
): { feederId: FeederId; exact: boolean } | null {
  if (feeders.length === 0) return null;
  const inside = findFeederContainingPoint(coord, feeders);
  if (inside !== null) return { feederId: inside, exact: true };
  return { feederId: nearestFeederByLine(coord, feeders).feederId, exact: false };
}

/** GPS match and search pinning, plus the confirm prompt for map-tap offers. */
export function PinTools({ feeders, onAdd, mapOffer, onDismissMapOffer }: PinToolsProps) {
  const { lang, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [geo, setGeo] = useState<GeoResult>({ kind: "idle" });

  const nameOf = (id: FeederId): string => feeders.find((f) => f.id === id)?.name[lang] ?? id;

  const results = useMemo(() => {
    const ids = searchFeeders(query, feeders);
    return feeders.filter((f) => ids.includes(f.id));
  }, [query, feeders]);

  function locate() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeo({ kind: "unavailable" });
      return;
    }
    setGeo({ kind: "locating" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const point: [number, number] = [pos.coords.longitude, pos.coords.latitude];
        const matched = findFeederContainingPoint(point, feeders);
        if (matched !== null) {
          setGeo({ kind: "matched", feederId: matched });
        } else if (feeders.length > 0) {
          setGeo({ kind: "no-match", nearest: nearestFeederByLine(point, feeders).feederId });
        } else {
          setGeo({ kind: "unavailable" });
        }
      },
      () => setGeo({ kind: "unavailable" }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }

  const btn =
    "min-h-12 min-w-12 rounded-lg border-2 border-border bg-surface px-4 py-2 text-lg font-semibold";

  return (
    <section aria-labelledby="add-heading" className="space-y-4">
      <h2 id="add-heading" className="text-2xl font-bold">
        {t("myFeeders.addHeading")}
      </h2>

      {mapOffer && (
        <div role="status" className="rounded-xl border-2 border-border bg-surface p-4">
          <p className="text-lg">{mapOffer.message}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className={btn} onClick={() => onAdd(mapOffer.feederId)}>
              {t("pin.search.add", { feeder: nameOf(mapOffer.feederId) })}
            </button>
            <button type="button" className={btn} onClick={onDismissMapOffer}>
              {t("pin.dismiss")}
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <button type="button" className={btn} onClick={locate} disabled={geo.kind === "locating"}>
          {t("pin.byLocation")}
        </button>

        {geo.kind === "locating" && <p role="status" className="text-lg">{t("pin.location.locating")}</p>}
        {geo.kind === "unavailable" && (
          <p role="alert" className="text-lg">{t("pin.location.unavailable")}</p>
        )}
        {geo.kind === "matched" && (
          <div role="status" className="space-y-2">
            <p className="text-lg">{t("pin.location.matched", { feeder: nameOf(geo.feederId) })}</p>
            <button
              type="button"
              className={btn}
              onClick={() => {
                onAdd(geo.feederId);
                setGeo({ kind: "idle" });
              }}
            >
              {t("pin.location.saveMatched", { feeder: nameOf(geo.feederId) })}
            </button>
          </div>
        )}
        {geo.kind === "no-match" && (
          <div role="status" className="space-y-2">
            <p className="text-lg">{t("pin.location.noMatch")}</p>
            <p className="text-lg">{t("pin.location.nearest", { feeder: nameOf(geo.nearest) })}</p>
            <button
              type="button"
              className={btn}
              onClick={() => {
                onAdd(geo.nearest);
                setGeo({ kind: "idle" });
              }}
            >
              {t("pin.search.add", { feeder: nameOf(geo.nearest) })}
            </button>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <label htmlFor="feeder-search" className="block text-lg font-semibold">
          {t("pin.search.label")}
        </label>
        <input
          id="feeder-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("pin.search.placeholder")}
          className="min-h-12 w-full rounded-lg border-2 border-border bg-surface px-3 text-lg"
        />
        {query.trim() !== "" &&
          (results.length === 0 ? (
            <p className="text-lg text-muted">{t("pin.search.noResults")}</p>
          ) : (
            <ul className="space-y-2">
              {results.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    className={`${btn} w-full text-left`}
                    onClick={() => onAdd(f.id)}
                  >
                    {t("pin.search.add", { feeder: f.name[lang] })}
                  </button>
                </li>
              ))}
            </ul>
          ))}
      </div>
    </section>
  );
}
