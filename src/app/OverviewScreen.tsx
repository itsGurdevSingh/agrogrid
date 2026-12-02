"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import { FeederDetailDrawer } from "@/components/dashboard/FeederDetailDrawer";
import { NowSummary } from "@/components/dashboard/NowSummary";
import { FeederRow } from "@/components/FeederRow";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import { useSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { deriveFeederRow, type FeederRowData } from "@/lib/feeder-row";
import { getSubstation } from "@/lib/seed";
import {
  assignmentsForDay,
  blockWindowForDay,
  projectedStartTime,
  resolveBlockForTime,
  rotationDayFor,
} from "@/lib/schedule-engine";
import type { Feeder, FeederId } from "@/lib/types";
import { useAreaSelection } from "@/store/areaStore";
import { getEffectiveStatuses, getQueueOrder } from "@/store/substationStore";
import {
  filterWatchlistBySubstation,
  getServerWatchlist,
  getWatchlist,
  subscribeWatchlist,
} from "@/store/watchlistStore";

interface Row {
  feeder: Feeder;
  data: FeederRowData;
}

const LIST_CLASS = "divide-y divide-border overflow-hidden rounded-lg border border-border";
const HEADING_CLASS = "text-base font-semibold";

/**
 * Overview: header, Now_Summary, "My feeders" (this substation only) and
 * "All feeders" in Queue_Order, as compact Feeder_Rows in bordered lists.
 */
export function OverviewScreen() {
  const { lang, t } = useLanguage();
  const substationId = useSubstationId();
  const snapshot = useSubstation(substationId);
  const nowMs = useNow();
  const area = useAreaSelection();
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlist, getServerWatchlist);
  const [selectedId, setSelectedId] = useState<FeederId | null>(null);
  // Element that opened the drawer; focus returns to it on close.
  const openerRef = useRef<HTMLElement | null>(null);

  // Capture phase records the clicked row button before the row handler runs.
  const recordOpener = (e: MouseEvent<HTMLElement>) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>("button");
    if (button) openerRef.current = button;
  };

  const substation = getSubstation(substationId);
  const substationName = substation?.name[lang] ?? substationId;
  const villageRef = area?.villageRef ?? null;
  const villageName =
    villageRef !== null
      ? (substation?.villages.find((v) => v.id === villageRef)?.name[lang] ?? villageRef)
      : (area?.pinCode ?? null);

  const rows = useMemo<Row[] | null>(() => {
    if (nowMs === null) return null;
    const { state } = snapshot;
    const statuses = getEffectiveStatuses(snapshot, nowMs);
    const order = getQueueOrder(snapshot, nowMs);
    const currentEndMs = resolveBlockForTime(nowMs).endMs;
    const day = rotationDayFor(nowMs);
    const todays = assignmentsForDay(state.rotation, day);
    return order.flatMap((id, i): Row[] => {
      const feeder = state.feeders[id];
      if (!feeder) return [];
      const projectedStartMs = projectedStartTime(id, state.rotation, nowMs);
      const nextStartMs =
        projectedStartMs <= nowMs
          ? projectedStartTime(id, state.rotation, currentEndMs)
          : projectedStartMs;
      const block = todays[id];
      const blockWindow =
        block === undefined || block === "IDLE" ? undefined : blockWindowForDay(day, block);
      const fault = state.faults.find((f) => f.feederId === id && !f.resolved);
      return [
        {
          feeder,
          data: deriveFeederRow(
            id,
            statuses[id],
            i + 1,
            blockWindow,
            state.compensation[id],
            nextStartMs,
            currentEndMs,
            fault,
            nowMs,
          ),
        },
      ];
    });
  }, [snapshot, nowMs]);

  const savedRows = useMemo(() => {
    const saved = new Set<string>(filterWatchlistBySubstation(watchlist, substationId));
    return (rows ?? []).filter((r) => saved.has(r.feeder.id));
  }, [rows, watchlist, substationId]);

  const renderRow = (row: Row) => (
    <FeederRow key={row.feeder.id} feeder={row.feeder} row={row.data} onSelect={setSelectedId} />
  );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8" onClickCapture={recordOpener}>
      <header className="flex min-w-0 items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-xl font-semibold md:text-2xl">{substationName}</h1>
          {villageName !== null && (
            <p className="break-words text-[15px] text-muted">{villageName}</p>
          )}
        </div>
        <Link
          href="/setup?step=area"
          className="inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-lg border border-border px-4 text-[15px] font-semibold hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground"
        >
          {t("overview.change")}
        </Link>
      </header>

      <NowSummary />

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
          {savedRows.length > 0 ? (
            <section aria-labelledby="overview-saved-heading" className="space-y-4">
              <h2 id="overview-saved-heading" className={HEADING_CLASS}>
                {t("page.myFeeders.title")}
              </h2>
              <ul className={LIST_CLASS}>{savedRows.map(renderRow)}</ul>
            </section>
          ) : (
            <p
              data-testid="overview-empty-hint"
              className="flex min-w-0 flex-wrap items-center gap-x-2 text-[15px] text-muted"
            >
              <span className="min-w-0 break-words">{t("overview.emptyHint")}</span>
              <Link
                href="/map"
                className="inline-flex min-h-12 items-center font-semibold text-foreground underline"
              >
                {t("nav.map")}
              </Link>
            </p>
          )}

          <section aria-labelledby="overview-all-heading" className="space-y-4">
            <h2 id="overview-all-heading" className={HEADING_CLASS}>
              {t("page.allFeeders.title")}
            </h2>
            <ul className={LIST_CLASS}>{rows.map(renderRow)}</ul>
          </section>
        </>
      )}
    </div>
  );
}
