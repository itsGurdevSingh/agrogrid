"use client";

import { useMemo } from "react";
import { SummaryTile } from "@/components/dashboard/SummaryTile";
import {
  FaultIcon,
  MakeUpPowerIcon,
  StatusActiveIcon,
  StatusQueuedIcon,
} from "@/components/icons";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import { useSubstation } from "@/hooks/useSubstation";
import { localizeNumerals } from "@/lib/clock";
import { projectedStartTime } from "@/lib/schedule-engine";
import { summarize, type Summary } from "@/lib/summary";
import type { CompensationWindow, FeederId } from "@/lib/types";
import { getEffectiveStatuses, getQueueOrder } from "@/store/substationStore";

const ICON_SIZE = 40;

/** The four Dashboard Summary_Tiles: running now, next turn, faults, make-up windows. */
export function SummaryRow() {
  const snapshot = useSubstation();
  const nowMs = useNow();
  const { lang, t } = useLanguage();
  const { formatDuration } = useFormatTime();

  const summary = useMemo<Summary | null>(() => {
    if (nowMs === null) return null;
    const { state } = snapshot;
    const statuses = getEffectiveStatuses(snapshot, nowMs);
    const queue = getQueueOrder(snapshot, nowMs);
    // Only pending or running windows count; ended ones are dropped here.
    const compensation: Record<FeederId, CompensationWindow | undefined> = {};
    for (const id of Object.keys(state.feeders)) {
      const w = state.compensation[id];
      if (w !== undefined && w.endMs > nowMs) compensation[id] = w;
    }
    const projected: Record<FeederId, number> = {};
    for (const id of Object.keys(state.feeders)) {
      projected[id] = projectedStartTime(id, state.rotation, nowMs);
    }
    return summarize(statuses, compensation, queue, projected);
  }, [snapshot, nowMs]);

  const num = (n: number | undefined): string =>
    n === undefined ? t("time.placeholder") : localizeNumerals(String(n), lang);

  let nextValue = t("common.none");
  let nextDetail: string | undefined;
  if (summary === null) {
    nextValue = t("time.placeholder");
  } else if (summary.next !== undefined && nowMs !== null) {
    const feeder = snapshot.state.feeders[summary.next.feederId];
    nextValue = feeder ? feeder.name[lang] : summary.next.feederId;
    const minutes = Math.max(0, Math.ceil((summary.next.startMs - nowMs) / 60_000));
    nextDetail = formatDuration(minutes);
  }

  return (
    <div
      className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      data-testid="summary-row"
    >
      <SummaryTile
        testId="summary-running"
        icon={<StatusActiveIcon size={ICON_SIZE} />}
        value={num(summary?.running)}
        label={t("dashboard.tile.running")}
        accentClass="text-status-active"
      />
      <SummaryTile
        testId="summary-next"
        icon={<StatusQueuedIcon size={ICON_SIZE} />}
        value={nextValue}
        detail={nextDetail}
        label={t("dashboard.tile.next")}
        accentClass="text-status-queued"
      />
      <SummaryTile
        testId="summary-faults"
        icon={<FaultIcon size={ICON_SIZE} />}
        value={num(summary?.faults)}
        label={t("dashboard.tile.faults")}
        accentClass="text-status-fault"
      />
      <SummaryTile
        testId="summary-makeup"
        icon={<MakeUpPowerIcon size={ICON_SIZE} />}
        value={num(summary?.makeUpWindows)}
        label={t("dashboard.tile.makeUp")}
        accentClass="text-status-compensation"
      />
    </div>
  );
}
