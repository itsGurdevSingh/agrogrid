"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import { FeederDetailDrawer } from "@/components/dashboard/FeederDetailDrawer";
import { KpiStrip } from "@/components/dashboard/KpiStrip";
import { FeederCard } from "@/components/FeederCard";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import { useSubstation } from "@/hooks/useSubstation";
import { projectedStartTime, resolveBlockForTime } from "@/lib/schedule-engine";
import type { CompensationWindow, Feeder, FeederId, FeederStatus } from "@/lib/types";
import { getEffectiveStatuses, getQueueOrder } from "@/store/substationStore";
import { getServerWatchlist, getWatchlist, subscribeWatchlist } from "@/store/watchlistStore";

interface Row {
  feeder: Feeder;
  status: FeederStatus;
  queuePosition: number;
  activeEndMs: number;
  nextStartMs: number;
  compensation?: CompensationWindow;
  faultSummary?: string;
}

const GRID_CLASS = "grid grid-cols-1 gap-4 lg:gap-6 xl:grid-cols-2";

/** Overview: KPI strip, saved feeders (when any), and all feeders in Queue_Order. */
export function OverviewScreen() {
  const { t } = useLanguage();
  const snapshot = useSubstation();
  const nowMs = useNow();
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlist, getServerWatchlist);
  const [selectedId, setSelectedId] = useState<FeederId | null>(null);
  // Element that opened the drawer; focus returns to it on close.
  const openerRef = useRef<HTMLElement | null>(null);

  // Capture phase runs before inner handlers stop propagation, so the Details
  // button is recorded as the opener when it is the one clicked.
  const recordOpener = (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    openerRef.current = target.closest<HTMLElement>("button, a") ?? e.currentTarget;
  };
  // Whole-card activation. Clicks from inner controls (pin, bell, contact) are ignored.
  const openFromCard = (e: MouseEvent<HTMLElement>, id: FeederId) => {
    const target = e.target as HTMLElement;
    if (target.closest("button, a, input, select, textarea")) return;
    openerRef.current = e.currentTarget;
    setSelectedId(id);
  };

  const rows = useMemo<Row[] | null>(() => {
    if (nowMs === null) return null;
    const { state } = snapshot;
    const statuses = getEffectiveStatuses(snapshot, nowMs);
    const order = getQueueOrder(snapshot, nowMs);
    const currentEndMs = resolveBlockForTime(nowMs).endMs;
    return order.flatMap((id, i): Row[] => {
      const feeder = state.feeders[id];
      if (!feeder) return [];
      const projectedStartMs = projectedStartTime(id, state.rotation, nowMs);
      const nextStartMs =
        projectedStartMs <= nowMs
          ? projectedStartTime(id, state.rotation, currentEndMs)
          : projectedStartMs;
      let faultSummary: string | undefined;
      if (statuses[id] === "FAULT") {
        const fault = state.faults.find((f) => f.feederId === id && !f.resolved);
        if (fault) {
          faultSummary =
            fault.category === "KNOWN" && fault.reason
              ? fault.reason
              : t(`fault.category.${fault.category}`);
        }
      }
      return [
        {
          feeder,
          status: statuses[id],
          queuePosition: i + 1,
          activeEndMs: currentEndMs,
          nextStartMs,
          compensation: state.compensation[id],
          faultSummary,
        },
      ];
    });
  }, [snapshot, nowMs, t]);

  const savedRows = useMemo(
    () => (rows ?? []).filter((row) => watchlist.includes(row.feeder.id)),
    [rows, watchlist],
  );

  const renderCard = (row: Row) => (
    <li
      key={row.feeder.id}
      className="min-w-0"
      data-testid="overview-feeder"
      data-selected={row.feeder.id === selectedId}
      tabIndex={-1}
      onClickCapture={recordOpener}
      onClick={(e) => openFromCard(e, row.feeder.id)}
    >
      <FeederCard
        feeder={row.feeder}
        status={row.status}
        nowMs={nowMs}
        queuePosition={row.queuePosition}
        activeEndMs={row.activeEndMs}
        nextStartMs={row.nextStartMs}
        compensation={row.compensation}
        faultSummary={row.faultSummary}
        onSelect={setSelectedId}
      />
    </li>
  );

  return (
    <div className="flex flex-col gap-8">
      <KpiStrip />
      <FeederDetailDrawer
        feederId={selectedId}
        onClose={() => setSelectedId(null)}
        returnFocusRef={openerRef}
      />

      {rows === null ? (
        <p role="status" className="text-sm text-muted">
          {t("common.loading")}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted">{t("feeder.noData")}</p>
      ) : (
        <>
          {savedRows.length > 0 && (
            <section aria-labelledby="overview-saved-heading" className="space-y-4">
              <h2 id="overview-saved-heading" className="text-base font-semibold">
                {t("overview.saved")}
              </h2>
              <ul className={GRID_CLASS}>{savedRows.map(renderCard)}</ul>
            </section>
          )}

          <section aria-labelledby="overview-all-heading" className="space-y-4">
            <h2 id="overview-all-heading" className="text-base font-semibold">
              {t("overview.all")}
            </h2>
            <ul className={GRID_CLASS}>{rows.map(renderCard)}</ul>
            {watchlist.length === 0 && (
              <div
                data-testid="overview-empty-hint"
                className="space-y-3 rounded-lg border border-border bg-surface p-4 md:p-5"
              >
                <p className="text-base font-semibold">{t("watchlist.empty.title")}</p>
                <p className="text-sm text-muted">{t("watchlist.empty.help")}</p>
                <Link
                  href="/map"
                  className="inline-flex min-h-12 items-center justify-center rounded-lg bg-primary px-4 text-[15px] font-semibold text-on-primary"
                >
                  {t("nav.map")}
                </Link>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
