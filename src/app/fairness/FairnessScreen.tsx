"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import { useSubstation } from "@/hooks/useSubstation";
import { localizeNumerals } from "@/lib/clock";
import {
  fairnessSchedule,
  rotationDayFor,
  rotationDayStartMs,
} from "@/lib/schedule-engine";
import type { BlockId } from "@/lib/types";
import {
  getServerWatchlist,
  getWatchlist,
  subscribeWatchlist,
} from "@/store/watchlistStore";

const DAYS = 7;

type Kind = "day" | "night" | "idle";

function kindOf(block: BlockId): Kind {
  if (block === "IDLE") return "idle";
  return block === "C" ? "night" : "day";
}

const KIND_STYLE: Record<Kind, { icon: string; cell: string }> = {
  day: { icon: "☀", cell: "bg-accent text-on-accent" },
  night: { icon: "☾", cell: "bg-status-queued text-background" },
  idle: { icon: "⏸", cell: "bg-surface text-foreground border-dashed" },
};

/** Calendar date of a Rotation_Day (06:00-anchored), formatted in the language. */
function formatDayDate(day: number, lang: "en" | "pa"): string {
  const date = new Date(rotationDayStartMs(day));
  const text = new Intl.DateTimeFormat(lang === "pa" ? "pa-IN" : "en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
  return localizeNumerals(text, lang);
}

/** Seven-day fairness grid. Rows are Rotation_Days, columns are feeders. */
export function FairnessScreen() {
  const { lang, t } = useLanguage();
  const { state } = useSubstation();
  const nowMs = useNow();
  const watchlist = useSyncExternalStore(
    subscribeWatchlist,
    getWatchlist,
    getServerWatchlist,
  );

  const startDay = nowMs === null ? null : rotationDayFor(nowMs);
  const { rotation, feeders } = state;

  // Regenerated whenever the rotation (e.g. after Rotate Shift) or day changes.
  const schedule = useMemo(
    () => (startDay === null ? [] : fairnessSchedule(rotation, startDay, DAYS)),
    [rotation, startDay],
  );

  // Columns in slot order of the current sequence, which is stable and complete.
  const feederIds = useMemo(
    () => rotation.slots.filter((id) => feeders[id] !== undefined),
    [rotation, feeders],
  );
  const watched = useMemo(() => new Set<string>(watchlist), [watchlist]);

  return (
    <div className="flex w-full flex-col gap-4">
      <header>
        <h1 className="text-3xl font-bold">{t("page.fairness.title")}</h1>
        <p className="mt-1 text-lg text-muted">{t("page.fairness.subtitle")}</p>
      </header>

      <section aria-label={t("fairness.legend")}>
        <h2 className="sr-only">{t("fairness.legend")}</h2>
        <ul className="flex flex-wrap gap-2 text-base font-semibold">
          {(["day", "night", "idle"] as const).map((kind) => (
            <li
              key={kind}
              className={`flex min-h-12 items-center gap-2 rounded-lg border-2 border-border px-3 ${KIND_STYLE[kind].cell}`}
            >
              <span aria-hidden="true">{KIND_STYLE[kind].icon}</span>
              {t(`block.kind.${kind}`)}
            </li>
          ))}
          <li className="flex min-h-12 items-center gap-2 rounded-lg border-4 border-foreground px-3">
            <span aria-hidden="true">★</span>
            {t("fairness.yourFeeder")}
          </li>
        </ul>
      </section>

      {startDay === null ? (
        <p className="text-xl">{t("fairness.loading")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table
            aria-label={t("fairness.tableLabel")}
            className="w-full max-w-4xl table-fixed border-separate border-spacing-1 text-center"
          >
            <thead>
              <tr>
                <th scope="col" className="w-20 text-left text-base">
                  {t("fairness.day")}
                </th>
                {feederIds.map((id) => {
                  const isWatched = watched.has(id);
                  return (
                    <th
                      key={id}
                      scope="col"
                      data-watched={isWatched}
                      className={`rounded-lg border-2 px-1 py-2 text-base font-bold ${
                        isWatched ? "border-foreground bg-surface text-foreground" : "border-border"
                      }`}
                    >
                      {isWatched && <span aria-hidden="true">★ </span>}
                      {feeders[id].name[lang]}
                      {isWatched && <span className="sr-only"> ({t("fairness.saved")})</span>}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {schedule.map(({ day, assignments }) => {
                const dayLabel =
                  day === startDay
                    ? `${t("fairness.today")}, ${formatDayDate(day, lang)}`
                    : formatDayDate(day, lang);
                return (
                  <tr key={day} data-testid="fairness-row">
                    <th scope="row" className="text-left text-base font-semibold">
                      {dayLabel}
                    </th>
                    {feederIds.map((id) => {
                      const block = assignments[id];
                      const kind = kindOf(block);
                      const isWatched = watched.has(id);
                      const label = t("fairness.cell.label", {
                        feeder: feeders[id].name[lang],
                        day: dayLabel,
                        block: t(`block.short.${block}`),
                        kind: t(`block.kind.${kind}`),
                      });
                      return (
                        <td
                          key={id}
                          aria-label={label}
                          data-block={block}
                          data-kind={kind}
                          data-watched={isWatched}
                          className={`min-h-12 rounded-lg border-2 px-1 py-2 text-base font-bold ${
                            KIND_STYLE[kind].cell
                          } ${isWatched ? "border-4 border-foreground" : "border-transparent"}`}
                        >
                          <span aria-hidden="true" className="block text-2xl leading-none">
                            {KIND_STYLE[kind].icon}
                          </span>
                          <span aria-hidden="true" className="block">
                            {t(`block.short.${block}`)}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
