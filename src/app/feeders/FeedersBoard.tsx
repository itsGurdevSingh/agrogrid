"use client";

import { useMemo, useRef, useState } from "react";
import { FaultLinemanCard } from "@/components/FaultLinemanCard";
import { FeederCard } from "@/components/FeederCard";
import { MapView } from "@/components/map/MapView";
import { useLanguage } from "@/hooks/useLanguage";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useNow } from "@/hooks/useNow";
import { useSubstation } from "@/hooks/useSubstation";
import {
  assignmentsForDay,
  projectedStartTime,
  resolveBlockForTime,
  rotationDayFor,
} from "@/lib/schedule-engine";
import type { BlockId, CompensationWindow, Fault, Feeder, FeederId, FeederStatus } from "@/lib/types";
import { getEffectiveStatuses, getQueueOrder } from "@/store/substationStore";

interface Row {
  feeder: Feeder;
  status: FeederStatus;
  queuePosition: number;
  block: BlockId | null;
  /** Projected start of the feeder's turn (epoch ms); <= now when it holds the block. */
  projectedStartMs: number;
  /** End of the current block, used as the ACTIVE countdown target. */
  activeEndMs: number;
  /** Start of the next turn, used as the QUEUED countdown target. */
  nextStartMs: number;
  compensation?: CompensationWindow;
  fault?: Fault;
}

/** Live list of all feeders in Queue_Order, plus the map. Recomputed on every store change and clock tick. */
export function FeedersBoard() {
  const { t } = useLanguage();
  const { formatTime } = useFormatTime();
  const snapshot = useSubstation();
  const nowMs = useNow();
  const [selectedId, setSelectedId] = useState<FeederId | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ feederId: FeederId; seq: number } | null>(null);
  const mapSectionRef = useRef<HTMLElement>(null);

  // Select the feeder, fit the map to its zone and bring the map into view.
  const zoomTo = (id: FeederId): void => {
    setSelectedId(id);
    setFocusRequest((prev) => ({ feederId: id, seq: (prev?.seq ?? 0) + 1 }));
    mapSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const rows = useMemo<Row[] | null>(() => {
    if (nowMs === null) return null;
    const { state } = snapshot;
    const statuses = getEffectiveStatuses(snapshot, nowMs);
    const order = getQueueOrder(snapshot, nowMs);
    const currentBlock = resolveBlockForTime(nowMs);

    return order.flatMap((id, i): Row[] => {
      const feeder = state.feeders[id];
      if (!feeder) return [];
      const projectedStartMs = projectedStartTime(id, state.rotation, nowMs);
      // A feeder that holds the current block but is not ACTIVE (operator override)
      // waits for its following turn, which starts after the current block ends.
      const nextStartMs =
        projectedStartMs <= nowMs
          ? projectedStartTime(id, state.rotation, currentBlock.endMs)
          : projectedStartMs;
      const block = Number.isFinite(projectedStartMs)
        ? (assignmentsForDay(state.rotation, rotationDayFor(projectedStartMs))[id] ?? null)
        : null;
      return [
        {
          feeder,
          status: statuses[id],
          queuePosition: i + 1,
          block,
          projectedStartMs,
          activeEndMs: currentBlock.endMs,
          nextStartMs,
          compensation: state.compensation[id],
          fault: state.faults.find((f) => f.feederId === id && !f.resolved),
        },
      ];
    });
  }, [snapshot, nowMs]);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold">{t("page.allFeeders.title")}</h1>
        <p className="mt-1 text-lg text-muted">{t("page.allFeeders.subtitle")}</p>
      </header>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5 xl:items-start">
      <div className="min-w-0 xl:col-span-3">
      {rows === null ? (
        <p role="status" className="text-lg text-muted">
          {t("common.loading")}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-lg text-muted">{t("feeder.noData")}</p>
      ) : (
        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label={t("page.allFeeders.title")}>
          {rows.map((row) => {
            const active = row.status === "ACTIVE";
            return (
              <li
                key={row.feeder.id}
                data-testid="feeder-row"
                data-status={row.status}
                className={`flex min-w-0 flex-col gap-2 rounded-2xl p-1 ${
                  active ? "bg-surface ring-4 ring-status-active" : ""
                }`}
              >
                <FeederCard
                  feeder={row.feeder}
                  status={row.status}
                  nowMs={nowMs}
                  queuePosition={row.queuePosition}
                  activeEndMs={row.activeEndMs}
                  nextStartMs={row.nextStartMs}
                  compensation={row.compensation}
                  onZoom={zoomTo}
                />
                <dl className="grid grid-cols-2 gap-2 px-3 pb-2 text-base">
                  <div>
                    <dt className="text-muted">{t("feeder.block")}</dt>
                    <dd data-testid="feeder-block" className="font-semibold">
                      {row.block === null ? t("common.none") : t(`block.${row.block}`)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">{t("feeder.nextStart")}</dt>
                    <dd data-testid="feeder-start" className="font-semibold tabular-nums">
                      {Number.isFinite(row.projectedStartMs)
                        ? formatTime(row.projectedStartMs)
                        : t("common.none")}
                    </dd>
                  </div>
                </dl>
                {row.status === "FAULT" && row.fault && (
                  <FaultLinemanCard
                    feeder={row.feeder}
                    fault={row.fault}
                    compensation={row.compensation}
                  />
                )}
              </li>
            );
          })}
        </ol>
      )}

      </div>

      <section
        ref={mapSectionRef}
        aria-label={t("map.title")}
        className="min-w-0 scroll-mt-4 xl:sticky xl:top-4 xl:col-span-2"
      >
        <h2 className="mb-2 text-2xl font-bold">{t("map.title")}</h2>
        <MapView
          selectedFeederId={selectedId}
          focusRequest={focusRequest}
          className="h-96 w-full overflow-hidden rounded-xl border-2 border-border xl:h-[32rem]"
        />
      </section>
      </div>
    </div>
  );
}
