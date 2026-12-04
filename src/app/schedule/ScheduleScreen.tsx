"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ChartLegend, SupplyChart, type ChartRow } from "@/components/chart/SupplyChart";
import { Button, LinkButton } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { chartSegments, type ChartSegment, type SegmentKind } from "@/lib/day-chart";
import { permitCuts } from "@/lib/permits";
import {
  ROTATION_ANCHOR_MS,
  MS_PER_DAY,
  rotationDayFor,
  rotationDayStartMs,
  WALL_CLOCK_OFFSET_MS,
} from "@/lib/schedule-engine";
import { SEED_SUBSTATIONS } from "@/lib/seed";
import type { FeederId } from "@/lib/types";
import { weekStartDay } from "@/lib/weekly";
import { useOps } from "@/store/opsStore";
import { filterWatchlistBySubstation, getServerWatchlist, getWatchlist, subscribeWatchlist } from "@/store/watchlistStore";

const TZ_MIN = WALL_CLOCK_OFFSET_MS / 60_000;

interface PickedDay {
  dayStartMs: number;
  segments: ChartSegment[];
}

/** Weekly schedule: a 24-hour grid, one row per day, for one feeder. History is kept. */
export function ScheduleScreen() {
  const { lang, t } = useLanguage();
  const fmt = useFormatTime();
  const router = useRouter();
  const params = useSearchParams();
  const nowMs = useNow();
  const ownSubstationId = useSelectedSubstationId();
  const [substationId, setSubstationId] = useState(ownSubstationId);
  const { state } = useSubstation(substationId);
  const ops = useOps(substationId);
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlist, getServerWatchlist);
  const [weekOffset, setWeekOffset] = useState(0);
  const [picked, setPicked] = useState<PickedDay | null>(null);
  const [pickSubstation, setPickSubstation] = useState(false);
  const [chosen, setChosen] = useState<FeederId | null>(params.get("feeder"));
  const subRef = useRef<HTMLButtonElement>(null);

  const feederIds = state.rotation.slots;
  // Opens on a feeder the farmer follows; otherwise on the first feeder.
  const followedHere = filterWatchlistBySubstation(watchlist, substationId).filter((id) => feederIds.includes(id));
  const highlightId: FeederId = chosen !== null && feederIds.includes(chosen) ? chosen : (followedHere[0] ?? feederIds[0] ?? "");
  const nameOf = (id: FeederId): string => state.feeders[id]?.name[lang] ?? id;
  const substationName = SEED_SUBSTATIONS.find((s) => s.id === substationId)?.name[lang] ?? substationId;

  const kindLabels: Record<SegmentKind, string> = {
    SUPPLY: t("weekly.kSupply"),
    EXTRA: t("weekly.kExtra"),
    CUT: t("weekly.tagCut"),
    PERMIT: t("weekly.tagPermit"),
    FAULT: t("weekly.tagFault"),
  };

  const lines = (segments: readonly ChartSegment[]): string[] =>
    segments
      .slice()
      .sort((a, b) => a.startMs - b.startMs)
      .map((s) =>
        t("weekly.dayLine", { from: fmt.formatTime(s.startMs), to: fmt.formatTime(s.endMs), kind: kindLabels[s.kind] }),
      );

  const model = useMemo(() => {
    if (nowMs === null) return null;
    const startDay = weekStartDay(nowMs, weekOffset, TZ_MIN);
    const cuts = [...(state.plannedCuts ?? []), ...permitCuts(ops.permits, nowMs)];
    const days = Array.from({ length: 7 }, (_, i) => {
      // Calendar day, midnight to midnight; rotation days start at 06:00.
      const dayStartMs = rotationDayStartMs(startDay + i) - ROTATION_ANCHOR_MS;
      const segments = chartSegments(
        { feederId: highlightId, rotation: state.rotation, edits: ops.edits, faults: state.faults, cuts, nowMs },
        dayStartMs,
        dayStartMs + MS_PER_DAY,
      );
      return { dayStartMs, segments };
    });
    return { days, todayStartMs: rotationDayStartMs(rotationDayFor(nowMs)) - ROTATION_ANCHOR_MS };
  }, [nowMs, weekOffset, state.rotation, state.faults, state.plannedCuts, ops.edits, ops.permits, highlightId]);

  const back = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push("/feeders");
  };

  const range =
    model === null
      ? ""
      : t("weekly.range", {
          from: fmt.formatDate(model.days[0].dayStartMs),
          to: fmt.formatDate(model.days[6].dayStartMs),
        });

  const rows: ChartRow[] =
    model === null
      ? []
      : model.days.map((d) => {
          const text = lines(d.segments);
          return {
            key: String(d.dayStartMs),
            label: fmt.formatDay(d.dayStartMs),
            ...(d.dayStartMs === model.todayStartMs ? { sublabel: t("weekly.todayMark") } : {}),
            dayStartMs: d.dayStartMs,
            segments: d.segments,
            summary: text.length === 0 ? t("weekly.dayNone") : text.join("; "),
            onSelect: () => setPicked({ dayStartMs: d.dayStartMs, segments: d.segments }),
          };
        });

  return (
    <div className="flex min-w-0 flex-col gap-[18px] px-5 pt-6 pb-5 md:px-10 md:pt-9 md:pb-7">
      <div className="flex flex-wrap items-start gap-2">
        <LinkButton
          href="/feeders"
          variant="outline"
          className="!min-h-0 !px-[11px] !py-2"
          onClick={(e) => {
            e.preventDefault();
            back();
          }}
        >
          {t("common.back")}
        </LinkButton>
        <LinkButton href="/" variant="outline" className="!min-h-0 !px-[11px] !py-2">
          {t("today.title")}
        </LinkButton>
      </div>

      <header className="flex flex-col gap-1">
        <p className="t-label text-muted">{t("weekly.eyebrow")}</p>
        <h1 className="t-title break-words text-ink">{t("weekly.title")}</h1>
        <p className="t-small break-words text-muted">{range}</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" className="!min-h-10 !px-[11px] !py-2" onClick={() => setWeekOffset((w) => w - 1)}>
          {t("weekly.prev")}
        </Button>
        <Button variant="outline" className="!min-h-10 !px-[11px] !py-2" onClick={() => setWeekOffset((w) => w + 1)}>
          {t("weekly.next")}
        </Button>
        <button
          ref={subRef}
          type="button"
          onClick={() => setPickSubstation(true)}
          aria-haspopup="dialog"
          className="t-control inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-panel px-[11px] py-2 text-ink"
        >
          <span className="break-words">{substationName}</span>
          <span aria-hidden="true">{"\u25BE"}</span>
        </button>
      </div>

      <div className="flex flex-col gap-[7px]">
        <p className="t-control text-ink">{t("weekly.highlighted", { feeder: nameOf(highlightId) })}</p>
        <div className="flex flex-wrap gap-2">
          {feederIds.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === highlightId}
              onClick={() => setChosen(id)}
              className={`t-control min-h-10 rounded-lg border px-[11px] py-2 text-ink ${
                id === highlightId ? "border-ink bg-soft" : "border-line bg-panel"
              }`}
            >
              {nameOf(id)}
            </button>
          ))}
        </div>
      </div>

      {model === null ? (
        <p role="status" className="t-small text-muted">
          {t("common.loading")}
        </p>
      ) : (
        <>
          <SupplyChart
            rows={rows}
            nowMs={nowMs}
            caption={t("weekly.chartLabel", { feeder: nameOf(highlightId) })}
            nowText={nowMs === null ? undefined : t("weekly.nowAt", { time: fmt.formatTime(nowMs) })}
            clock={fmt.timeFormat}
          />
          <ChartLegend labels={kindLabels} />
          <p className="t-small text-muted">{t("weekly.chartNote")}</p>
        </>
      )}

      <Sheet
        open={picked !== null}
        onClose={() => setPicked(null)}
        title={picked === null ? "" : t("weekly.dayTitle", { feeder: nameOf(highlightId), day: fmt.formatDay(picked.dayStartMs) })}
      >
        {picked !== null && (
          <>
            {lines(picked.segments).length === 0 ? (
              <p className="t-small text-muted">{t("weekly.dayNone")}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {lines(picked.segments).map((line) => (
                  <li key={line} className="t-row break-words tabular-nums text-ink">
                    {line}
                  </li>
                ))}
              </ul>
            )}
            <LinkButton
              href={`/feeders/${encodeURIComponent(highlightId)}`}
              variant="panel"
              className="w-full !bg-ink !text-on-ink"
            >
              {t("weekly.openFeeder")}
            </LinkButton>
            <Button variant="panel" className="w-full" onClick={() => setPicked(null)}>
              {t("common.close")}
            </Button>
          </>
        )}
      </Sheet>

      <Sheet
        open={pickSubstation}
        onClose={() => setPickSubstation(false)}
        title={t("weekly.chooseSubstation")}
        returnFocusRef={subRef}
      >
        <ul className="flex flex-col gap-2">
          {SEED_SUBSTATIONS.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                aria-pressed={s.id === substationId}
                onClick={() => {
                  setSubstationId(s.id);
                  setChosen(null);
                  setPickSubstation(false);
                }}
                className={`t-control flex min-h-11 w-full items-center justify-between gap-3 rounded-[10px] border bg-panel px-3 py-2.5 text-left text-ink ${
                  s.id === substationId ? "border-ink" : "border-line"
                }`}
              >
                <span className="break-words">{s.name[lang]}</span>
                <span aria-hidden="true">{s.id === substationId ? "\u2713" : ""}</span>
              </button>
            </li>
          ))}
        </ul>
        <Button variant="panel" className="w-full" onClick={() => setPickSubstation(false)}>
          {t("common.cancel")}
        </Button>
      </Sheet>
    </div>
  );
}
