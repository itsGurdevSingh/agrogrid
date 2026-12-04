"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ChoiceRow } from "@/components/area/ChoiceRow";
import { followFeeder, unfollowFeeder } from "@/components/feeders/feeder-actions";
import { ChevronLeftIcon, PinIcon, SearchIcon } from "@/components/icons/mono";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/hooks/useLanguage";
import { useLocate } from "@/hooks/useLocate";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { getSubstation, SEED_SUBSTATIONS } from "@/lib/seed";
import { rankSubstations } from "@/lib/substation-rank";
import type { DemoSubstation, FeederId } from "@/lib/types";
import { setAreaSelection } from "@/store/areaStore";
import { filterWatchlistBySubstation, getServerWatchlist, getWatchlist, subscribeWatchlist } from "@/store/watchlistStore";

/** At most this many substations are listed at once; Punjab has far too many to show them all. */
const PAGE = 5;

function matches(s: DemoSubstation, q: string): boolean {
  const text = q.trim().toLowerCase();
  if (text === "") return true;
  return [
    s.name.en,
    s.name.pa,
    s.district.en,
    s.district.pa,
    ...s.pinCodes,
    ...s.villages.flatMap((v) => [v.name.en, v.name.pa, v.pinCode]),
    ...s.feeders.flatMap((f) => [f.name.en, f.name.pa]),
  ].some((h) => h.toLowerCase().includes(text));
}

/**
 * Change area on one screen: search (results capped, nearest first), pick a substation, and pick
 * its feeders right there. Saving switches the area and follows the chosen feeders.
 */
export function AreaScreen() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const currentId = useSelectedSubstationId();
  const locate = useLocate();
  const asked = useRef(false);
  const inputId = useId();
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlist, getServerWatchlist);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<FeederId> | null>(null);

  const selectedId = pickedId ?? currentId;
  const chosen = getSubstation(selectedId);
  const current = getSubstation(currentId);

  // Nearest first: ask for the location once, unless the browser already refused.
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    const perms = typeof navigator !== "undefined" ? navigator.permissions : undefined;
    if (perms === undefined) return;
    perms
      .query({ name: "geolocation" })
      .then((st) => {
        if (st.state === "granted") locate.locate();
      })
      .catch(() => undefined);
  }, [locate]);

  const ranked = useMemo(
    () => rankSubstations(SEED_SUBSTATIONS, locate.position).filter((r) => r.substation.id !== currentId && matches(r.substation, query)),
    [locate.position, query, currentId],
  );
  const shown = ranked.slice(0, limit);

  // Feeders already followed in the chosen substation start ticked; a new substation starts with all ticked.
  const followedThere = useMemo(() => new Set<FeederId>(chosen === undefined ? [] : filterWatchlistBySubstation(watchlist, chosen.id)), [chosen, watchlist]);
  const startTicked = useMemo(
    () => (chosen === undefined ? new Set<FeederId>() : followedThere.size > 0 || chosen.id === currentId ? followedThere : new Set<FeederId>(chosen.feeders.map((f) => f.id))),
    [chosen, followedThere, currentId],
  );
  const selected: ReadonlySet<FeederId> = picked ?? startTicked;

  const choose = (id: string) => {
    setPickedId(id);
    setPicked(null);
  };

  const toggle = (id: FeederId) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };

  const save = () => {
    if (chosen === undefined) return;
    if (chosen.id !== currentId) setAreaSelection({ substationId: chosen.id, pinCode: chosen.pinCodes[0] ?? null, villageRef: null });
    for (const f of chosen.feeders) {
      if (selected.has(f.id)) followFeeder(f.id);
      else if (followedThere.has(f.id)) unfollowFeeder(f.id);
    }
    router.push("/");
  };

  const kmText = (km: number | undefined) => (km === undefined ? "" : `${km < 10 ? km.toFixed(1) : Math.round(km)} km \u00b7 `);

  return (
    <div className="flex min-w-0 flex-col gap-4 px-5 pt-5 pb-28 md:px-10 md:pt-9 md:pb-10">
      <Link href="/settings" className="t-control -ml-1 inline-flex min-h-11 w-fit items-center gap-1 rounded-lg px-1 text-muted hover:text-ink">
        <ChevronLeftIcon size={18} />
        {t("area.back")}
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="t-title text-ink">{t("area.changeTitle")}</h1>
        <p className="t-small text-muted">{t("area.changeSub")}</p>
      </header>

      <div className="grid min-w-0 gap-5 lg:grid-cols-2 lg:items-start lg:gap-8">
        <section aria-labelledby="pick-sub" className="flex min-w-0 flex-col gap-3">
          <h2 id="pick-sub" className="sr-only">
            {t("setup.findSubs")}
          </h2>

          {/* Where you are now; tap it to go back to it. */}
          {current !== undefined && (
            <div className="flex min-w-0 flex-col gap-1">
              <p className="t-label text-muted">{t("area.chosen")}</p>
              <ChoiceRow
                title={current.name[lang]}
                subtitle={`${current.district[lang]} \u00b7 ${current.pinCodes.join(", ")}`}
                selected={selectedId === currentId}
                onClick={() => choose(currentId)}
              />
            </div>
          )}

          <div className="relative">
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
              <SearchIcon />
            </span>
            <input
              id={inputId}
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(PAGE);
              }}
              autoComplete="off"
              aria-label={t("setup.searchHint")}
              placeholder={t("setup.searchHint")}
              className="t-body min-h-12 w-full rounded-[10px] border border-line bg-panel py-3 pr-3 pl-10 text-ink outline-none placeholder:text-muted focus:border-ink"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="t-label text-muted">{t(query.trim() !== "" ? "setup.listMatch" : locate.position !== null ? "setup.listNear" : "setup.listAll")}</p>
            {locate.position === null &&
              (locate.status === "locating" ? (
                <span className="t-small flex items-center gap-2 text-muted">
                  <span className="spinner" aria-hidden="true" />
                  {t("setup.findingNear")}
                </span>
              ) : (
                <button type="button" onClick={() => locate.locate()} className="t-control inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-ink hover:bg-soft">
                  <PinIcon size={15} />
                  {t("setup.useLocation")}
                </button>
              ))}
          </div>

          {shown.length === 0 ? (
            <p className="t-small text-muted">{t("setup.noSubs")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {shown.map(({ substation: s, distanceKm }) => (
                <li key={s.id}>
                  <ChoiceRow
                    title={s.name[lang]}
                    subtitle={`${kmText(distanceKm)}${t("setup.subLine", { n: s.feeders.length, district: s.district[lang] })}`}
                    selected={s.id === selectedId}
                    onClick={() => choose(s.id)}
                  />
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="t-small text-muted">{ranked.length > 0 ? t("area.showing", { shown: shown.length, total: ranked.length }) : ""}</p>
            {ranked.length > shown.length && (
              <Button variant="ghost" className="!min-h-11 !px-2" onClick={() => setLimit((l) => l + PAGE)}>
                {t("area.showMore", { n: Math.min(PAGE, ranked.length - shown.length) })}
              </Button>
            )}
          </div>
          {query.trim() === "" && ranked.length > PAGE && <p className="t-small text-muted">{t("area.typeToFind")}</p>}
        </section>

        {chosen !== undefined && (
          <section aria-labelledby="pick-feeders" className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-24">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="flex min-w-0 flex-col gap-0.5">
                <h2 id="pick-feeders" className="t-section break-words text-ink">
                  {t("area.feedersTitle", { name: chosen.name[lang] })}
                </h2>
                <p className="t-small text-muted">{t("area.feedersSub")}</p>
              </div>
              <button
                type="button"
                onClick={() => setPicked(new Set(selected.size === chosen.feeders.length ? [] : chosen.feeders.map((f) => f.id)))}
                className="t-control min-h-11 rounded-lg px-2 text-ink underline underline-offset-4 hover:text-muted"
              >
                {selected.size === chosen.feeders.length ? t("setup.clearAll") : t("setup.selectAll")}
              </button>
            </div>
            <ul className="flex flex-col gap-2">
              {chosen.feeders.map((f) => (
                <li key={f.id}>
                  <ChoiceRow title={f.name[lang]} subtitle={f.landmarks.map((l) => l.name[lang]).join(" \u00b7 ")} selected={selected.has(f.id)} onClick={() => toggle(f.id)} />
                </li>
              ))}
            </ul>
            <p className="t-small text-muted">{t("area.keepNote")}</p>
          </section>
        )}
      </div>

      {/* Always reachable: above the phone tab bar, or in the flow on desktop. */}
      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 border-t border-line bg-panel px-5 py-3 md:static md:border-0 md:bg-transparent md:p-0">
        <Button className="w-full md:w-fit md:min-w-72" disabled={chosen === undefined} onClick={save}>
          {chosen === undefined
            ? t("area.pickFirst")
            : selected.size === 1
              ? t("area.saveFollowOne")
              : t("area.saveFollow", { n: selected.size })}
        </Button>
      </div>
    </div>
  );
}
