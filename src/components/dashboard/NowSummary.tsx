"use client";

import { useMemo } from "react";
import { FaultIcon, MakeUpPowerIcon } from "@/components/icons";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import { useSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { localizeNumerals } from "@/lib/clock";
import { projectedStartTime } from "@/lib/schedule-engine";
import { nowSummary, type NowSummary as NowSummaryData } from "@/lib/summary";
import type { CompensationWindow, FeederId } from "@/lib/types";
import { getEffectiveStatuses, getQueueOrder } from "@/store/substationStore";

const LABEL_CLASS = "text-sm text-muted";
const TIME_CLASS = "text-2xl font-semibold leading-tight tabular-nums md:text-[28px]";

/**
 * One calm surface answering: who has power now and for how long, who is
 * next, and are there faults. Three lines, stacked below `md`, side by side
 * from `md` (Requirements 49.3 to 49.7, 49.11).
 */
export function NowSummary() {
  const substationId = useSubstationId();
  const snapshot = useSubstation(substationId);
  const nowMs = useNow();
  const { lang, t } = useLanguage();
  const { formatTime, formatDuration } = useFormatTime();

  const summary = useMemo<NowSummaryData | null>(() => {
    if (nowMs === null) return null;
    const { state } = snapshot;
    const statuses = getEffectiveStatuses(snapshot, nowMs);
    const queue = getQueueOrder(snapshot, nowMs);
    const compensation: Record<FeederId, CompensationWindow | undefined> = {};
    const projected: Record<FeederId, number> = {};
    for (const id of Object.keys(state.feeders)) {
      compensation[id] = state.compensation[id];
      projected[id] = projectedStartTime(id, state.rotation, nowMs);
    }
    return nowSummary(statuses, compensation, queue, projected, nowMs);
  }, [snapshot, nowMs]);

  const placeholder = t("time.placeholder");
  const { feeders } = snapshot.state;
  const nameOf = (id: FeederId): string => feeders[id]?.name[lang] ?? id;
  const num = (n: number): string => localizeNumerals(String(n), lang);

  return (
    <section
      data-testid="now-summary"
      className="grid min-w-0 grid-cols-1 gap-4 rounded-lg border border-border bg-surface p-4 md:grid-cols-3 md:gap-6 md:p-5"
    >
      <div data-testid="now-power" className="min-w-0 space-y-1">
        <h2 className={LABEL_CLASS}>{t("summary.powerNow")}</h2>
        {summary === null ? (
          <p className={TIME_CLASS}>{placeholder}</p>
        ) : summary.active.length === 0 ? (
          <p className="break-words text-[15px] font-semibold">{t("kpi.noneActive")}</p>
        ) : (
          <ul className="space-y-1">
            {summary.active.map((a) => (
              <li key={a.feederId} className="min-w-0">
                <p className={TIME_CLASS}>{formatDuration(a.remainingMinutes)}</p>
                <p className="break-words text-[15px] text-muted">{nameOf(a.feederId)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div
        data-testid="now-next"
        className="min-w-0 space-y-1 border-t border-border pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0"
      >
        <h2 className={LABEL_CLASS}>{t("summary.next")}</h2>
        {summary === null ? (
          <p className="text-[15px] font-semibold tabular-nums">{placeholder}</p>
        ) : summary.next === undefined ? (
          <p className="text-[15px] font-semibold">{t("common.none")}</p>
        ) : (
          <>
            <p className="break-words text-[15px] font-semibold">{nameOf(summary.next.feederId)}</p>
            <p className="break-words text-[15px] tabular-nums text-muted">
              {formatTime(summary.next.startMs)} · {formatDuration(summary.next.remainingMinutes)}
            </p>
          </>
        )}
      </div>

      <div
        data-testid="now-faults"
        className="min-w-0 space-y-1 border-t border-border pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0"
      >
        <h2 className={LABEL_CLASS}>{t("kpi.system")}</h2>
        {summary === null ? (
          <p className="text-sm tabular-nums text-muted">{placeholder}</p>
        ) : (
          <>
            <p className="flex min-w-0 items-center gap-2 text-sm tabular-nums text-muted">
              <FaultIcon size={20} />
              <span className="min-w-0 break-words">
                {summary.faultCount === 0
                  ? t("summary.noFaults")
                  : t("summary.faults", { n: num(summary.faultCount) })}
              </span>
            </p>
            <p className="flex min-w-0 items-center gap-2 text-sm tabular-nums text-muted">
              <MakeUpPowerIcon size={20} />
              <span className="min-w-0 break-words">
                {t("summary.makeUp", { n: num(summary.makeUpPendingCount) })}
              </span>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
