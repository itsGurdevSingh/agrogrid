"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { PinIcon, SearchIcon } from "@/components/icons/mono";
import { useLanguage } from "@/hooks/useLanguage";
import { useLocate } from "@/hooks/useLocate";
import { SEED_SUBSTATIONS } from "@/lib/seed";
import { rankSubstations } from "@/lib/substation-rank";
import type { DemoSubstation } from "@/lib/types";
import { ChoiceRow } from "./ChoiceRow";

function matchesQuery(s: DemoSubstation, q: string): boolean {
  const text = q.trim().toLowerCase();
  if (text === "") return true;
  const hay = [
    s.name.en,
    s.name.pa,
    s.district.en,
    s.district.pa,
    ...s.pinCodes,
    ...s.villages.flatMap((v) => [v.name.en, v.name.pa, v.pinCode]),
    ...s.feeders.flatMap((f) => [f.name.en, f.name.pa, ...f.transformers.map((tr) => tr.id)]),
  ];
  return hay.some((h) => h.toLowerCase().includes(text));
}

/**
 * Finds the farmer's substation: asks for the location right away (unless it was refused before) so
 * the nearest substations come first, with a search by village, PIN or substation name.
 */
export function SubstationPicker({
  selectedId,
  onSelect,
}: {
  selectedId: string | null;
  onSelect: (substationId: string) => void;
}) {
  const { lang, t } = useLanguage();
  const locate = useLocate();
  const [query, setQuery] = useState("");
  const inputId = useId();
  const asked = useRef(false);

  // Nearby by default: ask once on open. If the browser already knows the answer is "no", do not ask.
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    const ask = () => locate.locate();
    const perms = typeof navigator !== "undefined" ? navigator.permissions : undefined;
    if (perms === undefined) {
      ask();
      return;
    }
    perms
      .query({ name: "geolocation" })
      .then((st) => {
        if (st.state !== "denied") ask();
      })
      .catch(ask);
  }, [locate]);

  const ranked = useMemo(
    () => rankSubstations(SEED_SUBSTATIONS, locate.position).filter((r) => matchesQuery(r.substation, query)),
    [locate.position, query],
  );
  const searching = query.trim() !== "";
  const near = locate.position !== null;
  const heading = searching ? "setup.listMatch" : near ? "setup.listNear" : "setup.listAll";

  return (
    <section aria-labelledby={`${inputId}-h`} className="flex flex-col gap-3 py-1">
      <h2 id={`${inputId}-h`} className="sr-only">
        {t("setup.findSubs")}
      </h2>
      <div className="relative">
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
          <SearchIcon />
        </span>
        <input
          id={inputId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          aria-label={t("setup.searchHint")}
          placeholder={t("setup.searchHint")}
          className="t-body min-h-12 w-full rounded-[10px] border border-line bg-panel py-3 pr-3 pl-10 text-ink outline-none placeholder:text-muted focus:border-ink"
        />
      </div>

      {locate.status === "locating" ? (
        <p role="status" className="t-small flex items-center gap-2 text-muted">
          <span className="spinner" aria-hidden="true" />
          {t("setup.findingNear")}
        </p>
      ) : near ? null : (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => locate.locate()}
            className="t-control inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-line bg-panel px-3 text-ink hover:border-ink"
          >
            <PinIcon size={16} />
            {t("setup.useLocation")}
          </button>
          {(locate.denied || locate.unavailable) && <p className="t-small text-muted">{t("setup.locationOff")}</p>}
        </div>
      )}

      <p className="t-label pt-1 text-muted">{t(heading)}</p>
      {ranked.length === 0 && <p className="t-body text-muted">{t("setup.noSubs")}</p>}
      {ranked.map(({ substation: s, distanceKm }, i) => (
        <ChoiceRow
          key={s.id}
          title={s.name[lang]}
          {...(near && !searching && i === 0 ? { badge: t("setup.nearest") } : {})}
          subtitle={
            distanceKm === undefined
              ? t("setup.subLine", { n: s.feeders.length, district: s.district[lang] })
              : t("setup.subLineKm", { n: s.feeders.length, district: s.district[lang], km: distanceKm < 10 ? distanceKm.toFixed(1) : Math.round(distanceKm) })
          }
          selected={s.id === selectedId}
          onClick={() => onSelect(s.id)}
        />
      ))}
    </section>
  );
}
