"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { BellToggle } from "@/components/BellToggle";
import { DrawerFeederInfo } from "@/components/dashboard/DrawerFeederInfo";
import { DrawerStatusBlock } from "@/components/dashboard/DrawerStatusBlock";
import { FairnessWeek } from "@/components/dashboard/FairnessWeek";
import { FaultDetails } from "@/components/FaultLinemanCard";
import { CloseIcon, LinemanIcon } from "@/components/icons";
import { PinButton } from "@/components/PinButton";
import { ReportDrawer } from "@/components/reports/ReportDrawer";
import { ReportList } from "@/components/reports/ReportList";
import { StatusPill } from "@/components/StatusPill";
import { useCopyNumber } from "@/hooks/useCopyNumber";
import { useLanguage } from "@/hooks/useLanguage";
import { useModalA11y } from "@/hooks/useModalA11y";
import { useNow } from "@/hooks/useNow";
import { useSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { projectedStartTime, resolveBlockForTime } from "@/lib/schedule-engine";
import { buildTelHref } from "@/lib/tel";
import type { FeederId } from "@/lib/types";
import { getEffectiveStatuses, getQueueOrder } from "@/store/substationStore";

export interface FeederDetailDrawerProps {
  /** Feeder to show, or null when the drawer is closed. */
  feederId: FeederId | null;
  onClose: () => void;
  /** Element to focus on close (the card or Details button that opened it). */
  returnFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * Feeder detail drawer: full-screen sheet below md, right slide-over from md.
 * Opens in a portal with no URL change. Order: header (name, status pill, bell,
 * pin, close), status block with make-up power, fault details, Lineman card,
 * transformers and landmarks, 7-day fairness, field report button (FAULT only)
 * and this feeder's reports. Scoped to the selected substation.
 * Requirements: 51.1-51.11, 28.1, 9.9, 29.1, 29.2, 34.1-34.10
 */
export function FeederDetailDrawer(props: FeederDetailDrawerProps) {
  if (props.feederId === null || typeof document === "undefined") return null;
  return <DrawerBody {...props} feederId={props.feederId} />;
}

function DrawerBody({
  feederId,
  onClose,
  returnFocusRef,
}: FeederDetailDrawerProps & { feederId: FeederId }) {
  const { lang, t } = useLanguage();
  const substationId = useSubstationId();
  const snapshot = useSubstation(substationId);
  const nowMs = useNow();
  const panelRef = useRef<HTMLDivElement>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSaved, setReportSaved] = useState(false);

  const feeder = snapshot.state.feeders[feederId];
  const { state: copyState, copy, reset, manualRef } = useCopyNumber(
    feeder?.lineman.phone ?? "",
  );

  useModalA11y({ open: true, onClose, containerRef: panelRef, returnFocusRef });

  useEffect(() => reset, [reset]);

  if (!feeder) return null;

  const status =
    nowMs === null ? undefined : getEffectiveStatuses(snapshot, nowMs)[feederId];
  const fault = snapshot.state.faults.find(
    (f) => f.feederId === feederId && !f.resolved,
  );
  const compensation = snapshot.state.compensation[feederId];
  const name = feeder.name[lang];

  let queuePosition: number | undefined;
  let blockWindow: { startMs: number; endMs: number } | undefined;
  let activeEndMs: number | undefined;
  let nextStartMs: number | undefined;
  if (nowMs !== null) {
    const queueIndex = getQueueOrder(snapshot, nowMs).indexOf(feederId);
    if (queueIndex !== -1) queuePosition = queueIndex + 1;
    const currentBlock = resolveBlockForTime(nowMs);
    activeEndMs = currentBlock.endMs;
    const projectedStartMs = projectedStartTime(feederId, snapshot.state.rotation, nowMs);
    nextStartMs =
      projectedStartMs <= nowMs
        ? projectedStartTime(feederId, snapshot.state.rotation, currentBlock.endMs)
        : projectedStartMs;
    const windowStartMs = projectedStartMs <= nowMs ? currentBlock.startMs : projectedStartMs;
    if (Number.isFinite(windowStartMs)) {
      blockWindow = { startMs: windowStartMs, endMs: windowStartMs + currentBlock.endMs - currentBlock.startMs };
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-(--z-drawer) flex justify-end p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div
        className="absolute inset-0 bg-black/60"
        data-testid="feeder-drawer-backdrop"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="feeder-drawer-title"
        data-testid="feeder-detail-drawer"
        className="relative flex h-full max-h-[calc(100dvh-2rem)] w-full min-w-0 max-w-[calc(100vw-2rem)] flex-col overflow-y-auto break-words rounded-2xl border border-border bg-background text-foreground md:max-w-md"
      >
        <header className="sticky top-0 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-5 py-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h2 id="feeder-drawer-title" className="min-w-0 truncate text-lg font-semibold">
              {name}
            </h2>
            {status && <StatusPill status={status} />}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <BellToggle feederId={feederId} feederName={feeder.name} compact />
            <PinButton feederId={feederId} feederName={feeder.name} compact />
            <button
              type="button"
              onClick={onClose}
              aria-label={t("common.close")}
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-surface"
            >
              <CloseIcon size={24} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="flex flex-col gap-6 p-5">
          <DrawerStatusBlock
            status={status}
            nowMs={nowMs}
            queuePosition={queuePosition}
            blockWindow={blockWindow}
            activeEndMs={activeEndMs}
            nextStartMs={nextStartMs}
            compensation={compensation}
          />

          <section className="rounded-lg border border-border bg-surface p-4">
            {fault ? (
              <FaultDetails fault={fault} compensation={compensation} />
            ) : (
              <p data-testid="feeder-drawer-no-fault" className="text-base font-semibold">
                {t("drawer.noFault")}
              </p>
            )}
          </section>

          <section
            aria-labelledby="feeder-drawer-lineman"
            className="rounded-lg border border-border bg-surface p-4"
          >
            <h3 id="feeder-drawer-lineman" className="text-base font-semibold">
              {t("contact.title")}
            </h3>
            <p className="mt-3 inline-flex min-w-0 items-center gap-2 text-[15px] font-semibold">
              <LinemanIcon size={20} aria-hidden="true" />
              <span className="truncate">{feeder.lineman.name}</span>
            </p>
            <p
              ref={manualRef}
              data-testid="feeder-drawer-phone"
              className="mt-1 select-all text-lg font-semibold tabular-nums"
            >
              {feeder.lineman.phone}
            </p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={copy}
                className="min-h-12 flex-1 rounded-lg border border-border bg-surface-2 px-4 text-base font-semibold"
              >
                {copyState === "copied" ? t("contact.copied") : t("contact.copy")}
              </button>
              <a
                href={buildTelHref(feeder.lineman.phone)}
                className="flex min-h-12 flex-1 items-center justify-center rounded-lg border border-foreground bg-primary px-4 text-base font-bold text-on-primary"
              >
                {t("contact.call")}
              </a>
            </div>
            <p role="status" aria-live="polite" className="mt-2 min-h-6 text-base text-muted">
              {copyState === "copied" && t("contact.copied")}
              {copyState === "failed" && t("contact.copyManual")}
            </p>
          </section>

          <DrawerFeederInfo feeder={feeder} />

          <section aria-labelledby="feeder-drawer-fairness" className="flex flex-col gap-2">
            <h3 id="feeder-drawer-fairness" className="text-base font-semibold">
              {t("page.fairness.title")}
            </h3>
            <FairnessWeek
              feederId={feederId}
              rotation={snapshot.state.rotation}
              nowMs={nowMs}
            />
          </section>

          {status === "FAULT" && (
            <div>
              <button
                type="button"
                onClick={() => {
                  setReportSaved(false);
                  setReportOpen(true);
                }}
                className="flex min-h-12 w-full items-center justify-center rounded-lg border border-primary bg-primary px-4 text-[15px] font-semibold text-on-primary"
              >
                {t("report.button")}
              </button>
              {reportSaved && (
                <p role="status" className="mt-2 text-base font-semibold text-foreground">
                  {t("report.saved")}
                </p>
              )}
            </div>
          )}

          <section aria-labelledby="feeder-drawer-reports" className="flex flex-col gap-2">
            <h3 id="feeder-drawer-reports" className="text-base font-semibold">
              {t("reports.title")}
            </h3>
            <ReportList feederId={feederId} />
          </section>
        </div>
      </div>

      <ReportDrawer
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        feederId={feederId}
        feederName={name}
        linemanPhone={feeder.lineman.phone}
        onSaved={() => setReportSaved(true)}
      />
    </div>,
    document.body,
  );
}
