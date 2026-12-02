"use client";

import { useMemo } from "react";
import { FaultLinemanCard } from "@/components/FaultLinemanCard";
import { FeederCard } from "@/components/FeederCard";
import { MapView } from "@/components/map/MapView";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import { useSubstation } from "@/hooks/useSubstation";
import { formatTimeHHMM } from "@/lib/clock";
import {
  assignmentsForDay,
  projectedStartTime,
  resolveBlockForTime,
  rotationDayFor,
} from "@/lib/schedule-engine";
import type { BlockId, CompensationWindow, Fault, Feeder, FeederStatus } from "@/lib/types";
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
  const { t, lang } = useLanguage();
  const snapshot = useSubstation();
  const nowMs = useNow();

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

      {rows === null ? (
        <p role="status" className="text-lg text-muted">
          {t("common.loading")}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-lg text-muted">{t("feeder.noData")}</p>
      ) : (
        <ol className="flex flex-col gap-4" aria-label={t("page.allFeeders.title")}>
          {rows.map((row) => {
            const active = row.status === "ACTIVE";
            return (
              <li
                key={row.feeder.id}
                data-testid="feeder-row"
                data-status={row.status}
                className={`flex flex-col gap-3 rounded-2xl p-1 ${
                  active ? "bg-green-950 ring-4 ring-green-400" : ""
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
                />
                <dl className="grid grid-cols-2 gap-3 px-3 pb-2 text-lg">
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
                        ? formatTimeHHMM(row.projectedStartMs, lang)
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

      <section aria-label={t("map.title")}>
        <h2 className="mb-2 text-2xl font-bold">{t("map.title")}</h2>
        <MapView className="h-96 w-full overflow-hidden rounded-xl border-2 border-border" />
      </section>
    </div>
  );
}
