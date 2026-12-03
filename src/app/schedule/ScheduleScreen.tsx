"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useMemo, useRef, useState } from "react";
import { Button, LinkButton } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { rotationDayFor, WALL_CLOCK_OFFSET_MS } from "@/lib/schedule-engine";
import { SEED_SUBSTATIONS } from "@/lib/seed";
import type { FeederId } from "@/lib/types";
import { cellKey, markWeek, weekRows, weekStartDay, WEEK_COLUMNS, type CellMarks, type WeekCell } from "@/lib/weekly";

const TZ_MIN = WALL_CLOCK_OFFSET_MS / 60_000;

interface Picked {
  cell: WeekCell;
  marks: CellMarks | undefined;
  dayLabel: string;
}

/** Weekly schedule: seven days by four slots, with one feeder highlighted. */
export function ScheduleScreen() {
  const { lang, t } = useLanguage();
  const fmt = useFormatTime();
  const router = useRouter();
  const params = useSearchParams();
  const nowMs = useNow();
  const ownSubstationId = useSelectedSubstationId();
  const [substationId, setSubstationId] = useState(ownSubstationId);
  const { state } = useSubstation(substationId);
  const [weekOffset, setWeekOffset] = useState(0);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [pickSubstation, setPickSubstation] = useState(false);
  const [chosen, setChosen] = useState<FeederId | null>(params.get("feeder"));
  const subRef = useRef<HTMLButtonElement>(null);

  const feederIds = state.rotation.slots;
  const highlightId: FeederId =
    chosen !== null && feederIds.includes(chosen) ? chosen : (feederIds[0] ?? "");
  const nameOf = (id: FeederId): string => state.feeders[id]?.name[lang] ?? id;
  const substationName =
    SEED_SUBSTATIONS.find((s) => s.id === substationId)?.name[lang] ?? substationId;

  const model = useMemo(() => {
    if (nowMs === null) return null;
    const startDay = weekStartDay(nowMs, weekOffset, TZ_MIN);
    const rows = weekRows(state.rotation, startDay);
    return {
      rows,
      today: rotationDayFor(nowMs),
      marks: markWeek(rows, state.faults, state.plannedCuts ?? [], nowMs),
    };
  }, [nowMs, weekOffset, state.rotation, state.faults, state.plannedCuts]);

  const back = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push("/feeders");
  };

  const windowLabel = (cell: WeekCell): string =>
    cell.window === undefined
      ? t("weekly.reserve")
      : `${fmt.formatTime(cell.window.startMs)}–${fmt.formatTime(cell.window.endMs)}${cell.block === "C" ? ` ${t("weekly.plusOne")}` : ""}`;

  const cellClass = (cell: WeekCell): string =>
    `t-control flex min-h-10 w-full min-w-0 items-center rounded-md border p-2 text-left break-words text-ink ${
      cell.feederId === highlightId ? "border-highlight-line bg-highlight" : "border-line bg-soft"
    } ${cell.block === "IDLE" ? "border-dashed" : ""}`;

  const range =
    model === null
      ? ""
      : t("weekly.range", {
          from: fmt.formatDate(model.rows[0].startMs),
          to: fmt.formatDate(model.rows[6].startMs),
        });

  const pickCell = (cell: WeekCell, day: number, dayMs: number) =>
    setPicked({ cell, marks: model?.marks.get(cellKey(day, cell.block)), dayLabel: fmt.formatDay(dayMs) });

  /** Feeder name plus a text tag for an open fault, a scheduled cut or permit work. */
  const cellContent = (cell: WeekCell, day: number) => {
    const m = model?.marks.get(cellKey(day, cell.block));
    const tags: string[] = [];
    if (m?.fault !== undefined) tags.push(t("weekly.tagFault"));
    if (m?.cuts.some((x) => x.kind === "SCHEDULED")) tags.push(t("weekly.tagCut"));
    if (m?.cuts.some((x) => x.kind === "PERMIT")) tags.push(t("weekly.tagPermit"));
    return (
      <span className="flex min-w-0 flex-col gap-0.5">
        <span>{nameOf(cell.feederId)}</span>
        {tags.map((tag) => (
          <span key={tag} className="t-label text-muted">
            {tag}
          </span>
        ))}
      </span>
    );
  };

  return (
    <div className="flex min-w-0 flex-col gap-[18px] px-5 pt-6 pb-5 md:px-10 md:pt-9 md:pb-7">
      <div className="flex flex-wrap items-start gap-2">
        <LinkButton href="/feeders" variant="outline" className="!min-h-0 !px-[11px] !py-2" onClick={(e) => { e.preventDefault(); back(); }}>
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
          <span aria-hidden="true">▾</span>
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
                id === highlightId ? "border-highlight-line bg-highlight" : "border-line bg-soft"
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
          {/* From md: one table row per day. */}
          <div
            role="table"
            aria-label={t("weekly.tableLabel")}
            className="hidden flex-col gap-1.5 rounded-xl border border-line bg-panel p-3.5 md:flex"
          >
            <div role="row" className="grid grid-cols-[120px_repeat(4,minmax(0,1fr))] gap-2">
              <div role="columnheader" className="t-label p-2 text-muted">
                {t("weekly.day")}
              </div>
              {model.rows[0].cells.map((c) => (
                <div key={c.block} role="columnheader" className="t-label p-2 text-center text-muted">
                  {windowLabel(c)}
                </div>
              ))}
            </div>
            {model.rows.map((row) => {
              const isToday = row.day === model.today;
              return (
                <div
                  key={row.day}
                  role="row"
                  className={`grid grid-cols-[120px_repeat(4,minmax(0,1fr))] items-center gap-2 rounded-md ${
                    isToday ? "bg-soft" : ""
                  }`}
                >
                  <div role="rowheader" className="t-control p-2 text-muted">
                    {fmt.formatDay(row.startMs)}
                    {isToday && <span className="sr-only"> · {t("weekly.todayMark")}</span>}
                  </div>
                  {row.cells.map((cell) => (
                    <div key={cell.block} role="cell">
                      <button
                        type="button"
                        onClick={() => pickCell(cell, row.day, row.startMs)}
                        className={cellClass(cell)}
                        aria-label={t("weekly.cell", { feeder: nameOf(cell.feederId), window: windowLabel(cell) })}
                      >
                        {cellContent(cell, row.day)}
                      </button>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>

          {/* Below md: one card per day with the four slots stacked. */}
          <div className="flex flex-col gap-3 md:hidden">
            {model.rows.map((row) => {
              const isToday = row.day === model.today;
              return (
                <section
                  key={row.day}
                  aria-label={fmt.formatDay(row.startMs)}
                  className={`flex flex-col gap-1.5 rounded-xl border border-line p-3 ${isToday ? "bg-soft" : "bg-panel"}`}
                >
                  <h2 className="t-control text-muted">
                    {fmt.formatDay(row.startMs)}
                    {isToday ? ` · ${t("weekly.todayMark")}` : ""}
                  </h2>
                  {row.cells.map((cell) => (
                    <Fragment key={cell.block}>
                      <p className="t-label text-muted">{windowLabel(cell)}</p>
                      <button type="button" onClick={() => pickCell(cell, row.day, row.startMs)} className={cellClass(cell)}>
                        {cellContent(cell, row.day)}
                      </button>
                    </Fragment>
                  ))}
                </section>
              );
            })}
          </div>
          <p className="t-small text-muted">{t("weekly.legend")} {t("weekly.legendMarks")}</p>
        </>
      )}

      <Sheet
        open={picked !== null}
        onClose={() => setPicked(null)}
        title={t("weekly.windowTitle")}
      >
        {picked !== null && (
          <>
            <p className="t-row text-ink">{nameOf(picked.cell.feederId)}</p>
            <p className="t-small text-muted">
              {picked.cell.window === undefined
                ? t("weekly.windowReserve", { feeder: nameOf(picked.cell.feederId), day: picked.dayLabel })
                : t("weekly.windowBody", {
                    feeder: nameOf(picked.cell.feederId),
                    window: windowLabel(picked.cell),
                    day: picked.dayLabel,
                  })}
            </p>
            {picked.marks?.fault !== undefined && (
              <p className="t-small text-ink">
                {t(picked.marks.fault === "LIVE" ? "weekly.windowFaultLive" : "weekly.windowFaultAhead")}
              </p>
            )}
            {picked.marks?.cuts.map((c) => (
              <p key={c.id} className="t-small text-ink">
                {t("weekly.windowCutLine", {
                  kind: t(c.kind === "PERMIT" ? "weekly.tagPermit" : "weekly.tagCut"),
                  from: fmt.formatTime(c.startMs),
                  to: fmt.formatTime(c.endMs),
                })}
              </p>
            ))}
            <LinkButton
              href={`/feeders/${encodeURIComponent(picked.cell.feederId)}`}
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
                <span aria-hidden="true">{s.id === substationId ? "✓" : ""}</span>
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

export { WEEK_COLUMNS };


