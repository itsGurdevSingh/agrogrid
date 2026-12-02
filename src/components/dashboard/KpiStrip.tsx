"use client";

import { useMemo, type ReactNode } from "react";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { FaultIcon, MakeUpPowerIcon } from "@/components/icons";
import { StatusPill } from "@/components/StatusPill";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import { useSubstation } from "@/hooks/useSubstation";
import { localizeNumerals } from "@/lib/clock";
import { projectedStartTime } from "@/lib/schedule-engine";
import { summarize, type Summary } from "@/lib/summary";
import type { CompensationWindow, FeederId } from "@/lib/types";
import { getEffectiveStatuses, getQueueOrder } from "@/store/substationStore";

const VALUE_CLASS = "truncate text-xl font-semibold leading-tight tabular-nums md:text-[24px]";

/** Three uniform KPI cards: Active Feeder, Next in Queue, System Status. */
export function KpiStrip() {
  const snapshot = useSubstation();
  const nowMs = useNow();
  const { lang, t } = useLanguage();
  const { formatDuration } = useFormatTime();

  const summary = useMemo<Summary | null>(() => {
    if (nowMs === null) return null;
    const { state } = snapshot;
    const statuses = getEffectiveStatuses(snapshot, nowMs);
    const queue = getQueueOrder(snapshot, nowMs);
    const compensation: Record<FeederId, CompensationWindow | undefined> = {};
    const projected: Record<FeederId, number> = {};
    for (const id of Object.keys(state.feeders)) {
      const w = state.compensation[id];
      if (w !== undefined && w.endMs > nowMs) compensation[id] = w;
      projected[id] = projectedStartTime(id, state.rotation, nowMs);
    }
    return summarize(statuses, compensation, queue, projected);
  }, [snapshot, nowMs]);

  const placeholder = t("time.placeholder");
  const num = (n: number | undefined): string =>
    n === undefined ? placeholder : localizeNumerals(String(n), lang);

  const { feeders } = snapshot.state;
  const nameOf = (id: FeederId): string => feeders[id]?.name[lang] ?? id;

  let active: ReactNode = <p className={VALUE_CLASS}>{placeholder}</p>;
  if (summary !== null) {
    if (summary.activeFeederId !== undefined) {
      const id = summary.activeFeederId;
      active = (
        <>
          <p className="truncate text-xl font-semibold leading-tight md:text-[24px]">{nameOf(id)}</p>
          <div className="mt-1">
            <StatusPill status="ACTIVE" />
          </div>
        </>
      );
    } else {
      active = <p className="text-[15px] font-semibold leading-tight">{t("kpi.noneActive")}</p>;
    }
  }

  let next: ReactNode = <p className={VALUE_CLASS}>{placeholder}</p>;
  if (summary !== null) {
    if (summary.next !== undefined && nowMs !== null) {
      const minutes = Math.max(0, Math.ceil((summary.next.startMs - nowMs) / 60_000));
      next = (
        <>
          <p className="truncate text-xl font-semibold leading-tight md:text-[24px]">
            {nameOf(summary.next.feederId)}
          </p>
          <p className="truncate text-sm font-semibold tabular-nums text-muted">{formatDuration(minutes)}</p>
        </>
      );
    } else {
      next = <p className={VALUE_CLASS}>{t("common.none")}</p>;
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 md:grid-cols-1 lg:gap-6 xl:grid-cols-3" data-testid="kpi-strip">
      <KpiCard testId="kpi-active" label={t("kpi.active")}>
        {active}
      </KpiCard>
      <KpiCard testId="kpi-next" label={t("kpi.next")}>
        {next}
      </KpiCard>
      <KpiCard testId="kpi-system" label={t("kpi.system")}>
        <div className="flex items-center gap-2 tabular-nums">
          <FaultIcon size={20} />
          <span className="text-[15px] font-semibold md:text-lg">{num(summary?.faults)}</span>
          <span className="truncate text-sm text-muted">{t("kpi.faults")}</span>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          <MakeUpPowerIcon size={20} />
          <span className="text-[15px] font-semibold md:text-lg">{num(summary?.makeUpWindows)}</span>
          <span className="truncate text-sm text-muted">{t("kpi.makeUp")}</span>
        </div>
      </KpiCard>
    </div>
  );
}
