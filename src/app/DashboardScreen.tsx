"use client";

import { useMemo, useRef, useState } from "react";
import { DetailStage } from "@/components/dashboard/DetailStage";
import { SummaryRow } from "@/components/dashboard/SummaryRow";
import { FeederCard } from "@/components/FeederCard";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import { useSubstation } from "@/hooks/useSubstation";
import { projectedStartTime, resolveBlockForTime } from "@/lib/schedule-engine";
import type { CompensationWindow, Feeder, FeederId, FeederStatus } from "@/lib/types";
import { getEffectiveStatuses, getQueueOrder } from "@/store/substationStore";

interface Row {
  feeder: Feeder;
  status: FeederStatus;
  queuePosition: number;
  activeEndMs: number;
  nextStartMs: number;
  compensation?: CompensationWindow;
}

/** Dashboard: summary tiles, feeder cards in Queue_Order, and the detail stage. */
export function DashboardScreen() {
  const { t } = useLanguage();
  const snapshot = useSubstation();
  const nowMs = useNow();
  const [selectedId, setSelectedId] = useState<FeederId | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ feederId: FeederId; seq: number } | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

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
      return [
        {
          feeder,
          status: statuses[id],
          queuePosition: i + 1,
          activeEndMs: currentEndMs,
          nextStartMs,
          compensation: state.compensation[id],
        },
      ];
    });
  }, [snapshot, nowMs]);

  const select = (id: FeederId): void => {
    setSelectedId(id);
    // A plain selection fits the selected zone itself; drop any earlier zoom request.
    setFocusRequest(null);
    // Below lg the detail stage sits under the cards; bring it into view.
    if (typeof window !== "undefined" && !window.matchMedia("(min-width: 1024px)").matches) {
      requestAnimationFrame(() => {
        detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };

  // Zoom selects the feeder and asks the map to fit its zone, even when it is already selected.
  const zoomTo = (id: FeederId): void => {
    select(id);
    setFocusRequest((prev) => ({ feederId: id, seq: (prev?.seq ?? 0) + 1 }));
  };

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold">{t("dashboard.title")}</h1>
        <p className="mt-1 text-lg text-muted">{t("dashboard.subtitle")}</p>
      </header>

      <SummaryRow />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <section aria-label={t("dashboard.feeders")} className="min-w-0 lg:col-span-5">
          {rows === null ? (
            <p role="status" className="text-lg text-muted">
              {t("common.loading")}
            </p>
          ) : rows.length === 0 ? (
            <p className="text-lg text-muted">{t("feeder.noData")}</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {rows.map((row) => {
                const selected = row.feeder.id === selectedId;
                return (
                  <li key={row.feeder.id} data-testid="dashboard-feeder" data-selected={selected}>
                    {/* Pointer convenience only. Keyboard users select with the card's "View details" button. */}
                    <div
                      onClick={() => select(row.feeder.id)}
                      className={`cursor-pointer rounded-2xl p-1 ${selected ? "ring-4 ring-accent" : ""}`}
                    >
                      <FeederCard
                        feeder={row.feeder}
                        status={row.status}
                        nowMs={nowMs}
                        queuePosition={row.queuePosition}
                        activeEndMs={row.activeEndMs}
                        nextStartMs={row.nextStartMs}
                        compensation={row.compensation}
                        onSelect={select}
                        onZoom={zoomTo}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <div
          ref={detailRef}
          className="min-w-0 scroll-mt-4 lg:sticky lg:top-4 lg:col-span-7"
        >
          <DetailStage
            selectedFeederId={selectedId}
            onClose={() => setSelectedId(null)}
            mapProps={{ focusRequest }}
          />
        </div>
      </div>
    </div>
  );
}
