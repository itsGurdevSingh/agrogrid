"use client";

import { useState } from "react";
import { BellToggle } from "@/components/BellToggle";
import { ContactSheet } from "@/components/ContactSheet";
import { LinemanIcon, MakeUpPowerIcon } from "@/components/icons";
import { PinButton } from "@/components/PinButton";
import { ReportDrawer } from "@/components/reports/ReportDrawer";
import { StatusBadge } from "@/components/StatusBadge";
import { ZoomToFeederButton } from "@/components/ZoomToFeederButton";
import { useLanguage } from "@/hooks/useLanguage";
import { useFormatTime } from "@/hooks/useFormatTime";
import { formatRemaining, localizeNumerals, remainingTime } from "@/lib/clock";
import type { CompensationWindow, Feeder, FeederId, FeederStatus } from "@/lib/types";

export interface FeederCardProps {
  feeder: Feeder;
  status: FeederStatus;
  /** Current simulated time (epoch ms), or null before hydration. */
  nowMs: number | null;
  queuePosition?: number;
  /** End of the current block (ACTIVE countdown target). */
  activeEndMs?: number;
  /** Projected start of the next turn (QUEUED countdown target). */
  nextStartMs?: number;
  compensation?: CompensationWindow;
  /** Hide the bell, e.g. where the parent places its own. */
  showBell?: boolean;
  /** Hide the Contact Lineman button and sheet. Defaults to true. */
  showContact?: boolean;
  /** Show the one-tap Pin to My Feeders button. Defaults to true. */
  showPin?: boolean;
  /** Parent handler for pinning (to show its own notice). Defaults to saving directly. */
  onPin?: (feederId: FeederId) => void;
  /** When set, shows a "Zoom" button that fits the map to this feeder's zone. */
  onZoom?: (feederId: FeederId) => void;
  /** When set, shows a "View details" button. Keeps selection reachable by keyboard. */
  onSelect?: (feederId: FeederId) => void;
}

const ACCENT_BAR: Record<FeederStatus, string> = {
  ACTIVE: "bg-status-active",
  QUEUED: "bg-status-queued",
  FAULT: "bg-status-fault",
  COMPENSATION: "bg-status-compensation",
};

/**
 * Compact, scannable feeder card. Top: name, status pill, bell. Middle: big
 * countdown with a short label and the queue turn chip. Bottom: make-up power
 * chip (if any), lineman name and a Contact Lineman button. The status also
 * shows as a colored left accent bar. The phone number lives in ContactSheet.
 */
export function FeederCard({
  feeder,
  status,
  nowMs,
  queuePosition,
  activeEndMs,
  nextStartMs,
  compensation,
  showBell = true,
  showContact = true,
  showPin = true,
  onPin,
  onZoom,
  onSelect,
}: FeederCardProps) {
  const { lang, t } = useLanguage();
  const { formatTime } = useFormatTime();
  const [contactOpen, setContactOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSaved, setReportSaved] = useState(false);

  let timerLabel: string | null = null;
  let targetMs: number | undefined;
  if (status === "ACTIVE") {
    timerLabel = t("feeder.timer.left");
    targetMs = activeEndMs;
  } else if (status === "COMPENSATION") {
    timerLabel = t("feeder.timer.makeUpLeft");
    targetMs = compensation?.endMs;
  } else if (status === "QUEUED") {
    timerLabel = t("feeder.timer.startsIn");
    targetMs = nextStartMs;
  }

  const timerText =
    timerLabel !== null && targetMs !== undefined
      ? nowMs === null
        ? t("time.placeholder")
        : formatRemaining(remainingTime(nowMs, targetMs), lang)
      : null;

  return (
    <article
      aria-label={feeder.name[lang]}
      data-status={status}
      className="relative overflow-hidden rounded-xl border-2 border-border bg-surface py-3 pl-5 pr-4"
    >
      <span
        aria-hidden="true"
        data-testid="status-accent-bar"
        className={`absolute inset-y-0 left-0 w-2 ${ACCENT_BAR[status]}`}
      />

      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 flex-1 truncate text-xl font-bold">{feeder.name[lang]}</h3>
        <StatusBadge status={status} />
        {showBell && <BellToggle feederId={feeder.id} feederName={feeder.name} />}
      </div>

      {(timerText !== null || queuePosition !== undefined) && (
        <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
          {timerText !== null && (
            <div>
              <p className="text-base text-muted">{timerLabel}</p>
              <p
                data-testid="feeder-timer"
                aria-live="off"
                className="font-bold tabular-nums"
                style={{ fontSize: "max(32px, 2.25rem)", lineHeight: 1.1 }}
              >
                {timerText}
              </p>
            </div>
          )}
          {queuePosition !== undefined && (
            <span
              data-testid="feeder-turn"
              className="inline-flex min-h-8 items-center rounded-full border-2 border-border px-3 text-base font-semibold"
            >
              {t("feeder.turn", { n: localizeNumerals(String(queuePosition), lang) })}
            </span>
          )}
        </div>
      )}

      {compensation && (
        <p
          data-testid="feeder-compensation"
          className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-full border-2 border-status-compensation px-3 py-0.5 text-base font-semibold text-status-compensation"
        >
          <MakeUpPowerIcon size={20} aria-hidden="true" />
          <span>{t("feeder.makeUp")}:</span>
          <span className="tabular-nums">
            {formatTime(compensation.startMs)} - {formatTime(compensation.endMs)}
          </span>
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex min-w-0 items-center gap-1.5 text-base">
          <LinemanIcon size={20} aria-hidden="true" />
          <span className="truncate font-semibold">{feeder.lineman.name}</span>
        </p>
        {showContact && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setContactOpen(true);
            }}
            className="min-h-12 min-w-12 rounded-lg border-2 border-accent bg-accent px-4 text-base font-bold text-on-accent"
          >
            {t("contact.button")}
          </button>
        )}
      </div>

      {(showPin || onZoom || onSelect) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {onZoom && <ZoomToFeederButton feederId={feeder.id} feederName={feeder.name} onZoom={onZoom} />}
          {showPin && <PinButton feederId={feeder.id} feederName={feeder.name} onPin={onPin} />}
          {onSelect && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(feeder.id);
              }}
              aria-label={t("feeder.details.aria", { feeder: feeder.name[lang] })}
              className="min-h-12 min-w-12 rounded-lg border-2 border-border bg-surface px-4 text-lg font-bold text-foreground"
            >
              {t("feeder.details")}
            </button>
          )}
        </div>
      )}

      {status === "FAULT" && (
        <div className="mt-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setReportSaved(false);
              setReportOpen(true);
            }}
            className="flex min-h-12 w-full items-center justify-center rounded-lg border-2 border-danger bg-danger px-4 text-lg font-bold text-on-accent"
          >
            {t("report.button")}
          </button>
          {reportSaved && (
            <p role="status" className="mt-2 text-base font-semibold text-status-active">
              {t("report.saved")}
            </p>
          )}
          {/* Portaled, but React still bubbles its events to the clickable wrapper. */}
          <div onClick={(e) => e.stopPropagation()}>
            <ReportDrawer
              open={reportOpen}
              onClose={() => setReportOpen(false)}
              feederId={feeder.id}
              feederName={feeder.name[lang]}
              linemanPhone={feeder.lineman.phone}
              onSaved={() => setReportSaved(true)}
            />
          </div>
        </div>
      )}

      {showContact && (
        // The sheet is portaled, but React still bubbles its events to ancestors.
        <div onClick={(e) => e.stopPropagation()}>
          <ContactSheet
            open={contactOpen}
            onClose={() => setContactOpen(false)}
            name={feeder.lineman.name}
            phone={feeder.lineman.phone}
          />
        </div>
      )}
    </article>
  );
}
