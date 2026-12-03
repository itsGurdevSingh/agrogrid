"use client";

import { useRouter } from "next/navigation";
import { Fragment, useMemo, useRef, useState } from "react";
import { FeederTabs } from "@/components/feeders/FeederTabs";
import { SearchIcon } from "@/components/icons/mono";
import { MapView } from "@/components/map/MapView";
import type { MapHandle } from "@/components/map/types";
import { RowShell } from "@/components/today/FeederRow";
import { LinkButton } from "@/components/ui/Button";
import { Divider, PageHeading, PageRegions, Screen, SectionHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { useFeederViews } from "@/hooks/useFeederViews";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { useLocate } from "@/hooks/useLocate";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { nearestFeederByLine } from "@/lib/geo";
import type { FeederView } from "@/lib/feeder-view";
import { getSubstation } from "@/lib/seed";
import { searchFeeders } from "@/lib/search";
import type { FeederId } from "@/lib/types";

type Mode = "map" | "list";

function Segment({ active, children, onClick }: { active: boolean; children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`t-label inline-flex items-center whitespace-nowrap px-3 py-1.5 ${
        active
          ? "min-h-12 rounded-lg bg-ink text-on-ink"
          : "min-h-11 rounded-[10px] bg-soft text-muted"
      }`}
    >
      {children}
    </button>
  );
}

/** Find feeders: search, map or list view, near me, then follow from the detail page. */
export function FindFeedersScreen() {
  const { lang, t } = useLanguage();
  const fmt = useFormatTime();
  const { nowMs, all, followedIds } = useFeederViews();
  const substation = getSubstation(useSelectedSubstationId());
  const locate = useLocate();
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<Mode>("map");
  const [selectedId, setSelectedId] = useState<FeederId | null>(null);
  const handle = useRef<MapHandle | null>(null);
  const router = useRouter();

  const visible = useMemo<FeederView[]>(() => {
    const q = query.trim().toLowerCase();
    if (q === "") return all;
    const feeders = all.map((v) => v.feeder);
    const ids = new Set<FeederId>(searchFeeders(q, feeders));
    const placeMatch =
      substation !== undefined &&
      (substation.pinCodes.some((p) => p.includes(q)) ||
        substation.villages.some(
          (v) => v.name.en.toLowerCase().includes(q) || v.name.pa.includes(query.trim()) || v.pinCode.includes(q),
        ));
    return placeMatch ? all : all.filter((v) => ids.has(v.feeder.id));
  }, [all, query, substation]);

  const nearest = useMemo<FeederId | null>(() => {
    if (locate.position === null || all.length === 0) return null;
    return nearestFeederByLine(locate.position, all.map((v) => v.feeder)).feederId;
  }, [locate.position, all]);

  const target = visible.find((v) => v.feeder.id === (selectedId ?? nearest)) ?? visible[0];

  const rowSubtitle = (v: FeederView): string => {
    if (v.phase === "ON") return t("st.powerOn").replace("● ", "");
    if (v.phase === "MAKE_UP") return t("st.makeUp").replace("● ", "");
    if (v.phase === "FAULT_KNOWN" || v.phase === "FAULT_UNKNOWN") return t("today.faultTitle");
    if (v.nextStartMs !== undefined) return t("today.nextScheduledAt", { time: fmt.formatTime(v.nextStartMs) });
    return t("today.restDay");
  };

  const list = (
    <section aria-labelledby="zones" className="flex flex-col gap-3 py-1">
      <SectionHeading id="zones">{substation?.name[lang] ?? ""}</SectionHeading>
      <p className="t-small text-muted">
        {query.trim() === "" ? t("find.zones", { n: all.length }) : t("find.results", { n: visible.length })}
      </p>
      {visible.length === 0 && <p className="t-body text-muted">{t("find.noResults")}</p>}
      {visible.map((v, i) => (
        <Fragment key={v.feeder.id}>
          {i > 0 && <Divider />}
          <RowShell
            onClick={() => {
              setSelectedId(v.feeder.id);
              handle.current?.fitBounds();
            }}
            title={v.feeder.name[lang]}
            subtitle={`${v.feeder.id === nearest ? `${t("find.nearest")} · ` : ""}${rowSubtitle(v)}`}
            pill={<Pill>{t(v.phase === "ON" || v.phase === "MAKE_UP" ? "st.ON" : "st.OFF")}</Pill>}
          />
        </Fragment>
      ))}
      {target !== undefined && (
        <LinkButton href={`/feeders/${encodeURIComponent(target.feeder.id)}`} className="w-full">
          {followedIds.has(target.feeder.id)
            ? target.feeder.name[lang]
            : t("find.viewToFollow", { feeder: target.feeder.name[lang] })}
        </LinkButton>
      )}
    </section>
  );

  return (
    <Screen>
      <PageHeading title={t("find.title")} subtitle={t("find.subtitle")} />
      <PageRegions
        primary={
          <>
            <FeederTabs active="find" />
            <label className="flex h-12 min-h-12 w-full items-center gap-[9px] rounded-[10px] border border-line bg-soft p-[13px] text-muted focus-within:border-ink">
              <SearchIcon />
              <span className="sr-only">{t("find.placeholder")}</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("find.placeholder")}
                autoComplete="off"
                className="t-control min-w-0 flex-1 bg-transparent font-medium text-ink outline-none placeholder:text-ink"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <Segment active={mode === "map"} onClick={() => setMode("map")}>
                {t("find.map")}
              </Segment>
              <Segment active={mode === "list"} onClick={() => setMode("list")}>
                {t("find.list")}
              </Segment>
              <Segment
                active={false}
                onClick={() => {
                  locate.locate();
                  setMode("map");
                }}
              >
                {t("find.near")}
              </Segment>
            </div>
            {locate.status === "locating" && <p className="t-small text-muted">{t("find.locating")}</p>}
            {(locate.denied || locate.unavailable) && (
              <p className="t-small text-muted">{t("find.locationDenied")}</p>
            )}
            {mode === "map" && (
              <>
                <div
                  role="region"
                  aria-label={t("find.mapLabel")}
                  className="relative isolate h-[280px] w-full overflow-hidden rounded-[14px] bg-soft md:h-[330px]"
                >
                  <MapView
                    className="h-full w-full"
                    selectedFeederId={target?.feeder.id ?? null}
                    youPosition={locate.position}
                    onFeederTap={(id) => setSelectedId(id)}
                    onDetails={(id) => router.push(`/feeders/${encodeURIComponent(id)}`)}
                    onReady={(h) => {
                      handle.current = h;
                    }}
                  />
                </div>
                <p className="t-small text-muted">{t("find.legend")}</p>
              </>
            )}
            {nowMs === null && <p className="t-small text-muted">{t("common.loading")}</p>}
          </>
        }
        supporting={list}
      />
    </Screen>
  );
}


