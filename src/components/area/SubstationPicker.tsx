"use client";

import { useId, useMemo, useState } from "react";
import { Divider, SectionHeading } from "@/components/ui/Layout";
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

/** Search, "use my location" and a ranked list of substations. Used by setup and Change area. */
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

  const ranked = useMemo(
    () => rankSubstations(SEED_SUBSTATIONS, locate.position).filter((r) => matchesQuery(r.substation, query)),
    [locate.position, query],
  );
  const heading = locate.position !== null ? "setup.listNear" : query.trim() === "" ? "setup.listAll" : "setup.listMatch";

  return (
    <section aria-labelledby={`${inputId}-h`} className="flex flex-col gap-3 py-1">
      <SectionHeading id={`${inputId}-h`}>{t("setup.findSubs")}</SectionHeading>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="t-control text-ink">
          {t("setup.searchLabel")}
        </label>
        <input
          id={inputId}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
          className="t-small min-h-11 w-full rounded-[10px] border border-transparent bg-soft px-3 py-[11px] text-ink outline-none placeholder:text-muted focus:border-ink"
        />
      </div>
      <button
        type="button"
        onClick={() => locate.locate()}
        className="t-control flex min-h-11 w-full items-center justify-center rounded-[10px] bg-soft p-3 text-ink"
      >
        {t("setup.useLocation")}
      </button>
      {locate.status === "locating" && <p className="t-small text-muted">{t("setup.locating")}</p>}
      {(locate.denied || locate.unavailable) && <p className="t-small text-muted">{t("setup.locationOff")}</p>}
      <Divider />
      <p className="t-label text-muted">{t(heading)}</p>
      {ranked.length === 0 && <p className="t-body text-muted">{t("setup.noSubs")}</p>}
      {ranked.map(({ substation: s, distanceKm }) => (
        <ChoiceRow
          key={s.id}
          title={s.name[lang]}
          subtitle={
            distanceKm === undefined
              ? t("setup.subSub", { n: s.feeders.length, district: s.district[lang] })
              : t("setup.subSubKm", { n: s.feeders.length, district: s.district[lang], km: distanceKm.toFixed(1) })
          }
          selected={s.id === selectedId}
          onClick={() => onSelect(s.id)}
        />
      ))}
    </section>
  );
}
