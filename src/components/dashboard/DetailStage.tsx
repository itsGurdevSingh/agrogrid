"use client";

import { FaultLinemanCard } from "@/components/FaultLinemanCard";
import { ReportList } from "@/components/reports/ReportList";
import { MapView, type MapViewProps } from "@/components/map/MapView";
import { StatusBadge } from "@/components/StatusBadge";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import { useSubstation } from "@/hooks/useSubstation";
import type { FeederId } from "@/lib/types";
import { getEffectiveStatuses } from "@/store/substationStore";

export interface DetailStageProps {
  /** Selected feeder, or null/undefined to show the all-feeder map. */
  selectedFeederId?: FeederId | null;
  /** Called by the Back button to clear the selection. */
  onClose?: () => void;
  /** Extra props forwarded to the map (focus wiring is completed in task 29.2). */
  mapProps?: Omit<MapViewProps, "selectedFeederId" | "className">;
  className?: string;
}

const MAP_CLASS = "h-72 w-full overflow-hidden rounded-xl border-2 border-border sm:h-96";

/**
 * Right-hand stage of the dashboard. With no selection it shows the map of all
 * feeders. With a selection it shows a header (name, status, back button), the
 * map, the Fault and Lineman card when an unresolved fault exists, and a slot
 * the selected feeder's field reports. The Report field issue button lives in the\n * Fault and Lineman card, which is shown whenever the feeder is in FAULT.
 */
export function DetailStage({
  selectedFeederId = null,
  onClose,
  mapProps,
  className = "",
}: DetailStageProps) {
  const { lang, t } = useLanguage();
  const snapshot = useSubstation();
  const nowMs = useNow();

  const feeder = selectedFeederId ? snapshot.state.feeders[selectedFeederId] : undefined;

  if (!feeder) {
    return (
      <section aria-label={t("dash.detail.allFeeders")} className={`flex flex-col gap-3 ${className}`}>
        <h2 className="text-xl font-bold">{t("dash.detail.allFeeders")}</h2>
        <MapView {...mapProps} selectedFeederId={null} className={MAP_CLASS} />
        <p className="text-base text-muted">{t("dash.detail.select")}</p>
      </section>
    );
  }

  const status = nowMs === null ? undefined : getEffectiveStatuses(snapshot, nowMs)[feeder.id];
  const fault = snapshot.state.faults.find((f) => f.feederId === feeder.id && !f.resolved);
  const compensation = snapshot.state.compensation[feeder.id];

  return (
    <section aria-label={feeder.name[lang]} className={`flex flex-col gap-3 ${className}`}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 className="min-w-0 truncate text-xl font-bold">{feeder.name[lang]}</h2>
          {status && <StatusBadge status={status} />}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 rounded-lg border-2 border-border bg-surface px-4 text-base font-bold"
          >
            {t("dash.detail.back")}
          </button>
        )}
      </header>

      <MapView {...mapProps} selectedFeederId={feeder.id} className={MAP_CLASS} />

      {fault && <FaultLinemanCard feeder={feeder} fault={fault} compensation={compensation} />}

      <section aria-labelledby="detail-reports-heading" className="flex flex-col gap-2">
        <h3 id="detail-reports-heading" className="text-lg font-bold">
          {t("reports.title")}
        </h3>
        <ReportList feederId={feeder.id} />
      </section>
    </section>
  );
}
