"use client";

import { BellToggle } from "@/components/BellToggle";
import { StatusBadge } from "@/components/StatusBadge";
import { useLanguage } from "@/hooks/useLanguage";
import { formatRemaining, formatTimeHHMM, localizeNumerals, remainingTime } from "@/lib/clock";
import type { CompensationWindow, Feeder, FeederStatus } from "@/lib/types";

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
}

/** Feeder summary: status, lineman, live timer (>= 32px), compensation window. */
export function FeederCard({
  feeder,
  status,
  nowMs,
  queuePosition,
  activeEndMs,
  nextStartMs,
  compensation,
  showBell = true,
}: FeederCardProps) {
  const { lang, t } = useLanguage();

  let timerLabel: string | null = null;
  let targetMs: number | undefined;
  if (status === "ACTIVE") {
    timerLabel = t("feeder.remaining");
    targetMs = activeEndMs;
  } else if (status === "COMPENSATION") {
    timerLabel = t("feeder.compensationRemaining");
    targetMs = compensation?.endMs;
  } else if (status === "QUEUED") {
    timerLabel = t("feeder.startsIn");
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
      className={`rounded-xl border-2 bg-surface p-4 ${
        status === "ACTIVE" ? "border-green-400" : "border-border"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-2xl font-bold">{feeder.name[lang]}</h3>
        <StatusBadge status={status} />
      </div>

      {queuePosition !== undefined && (
        <p className="mt-1 text-lg text-muted">
          {t("feeder.queuePosition", { n: localizeNumerals(String(queuePosition), lang) })}
        </p>
      )}

      {timerText !== null && (
        <div className="mt-3">
          <p className="text-lg text-muted">{timerLabel}</p>
          <p
            data-testid="feeder-timer"
            aria-live="off"
            className="text-4xl font-bold tabular-nums"
            style={{ fontSize: "max(32px, 2.25rem)" }}
          >
            {timerText}
          </p>
        </div>
      )}

      {compensation && (
        <p data-testid="feeder-compensation" className="mt-3 text-lg font-semibold text-fuchsia-300">
          {t("feeder.compensationFrom", {
            start: formatTimeHHMM(compensation.startMs, lang),
            end: formatTimeHHMM(compensation.endMs, lang),
          })}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-lg">
          <p>{t("feeder.linemanLine", { name: feeder.lineman.name })}</p>
          <p className="text-muted">
            {t("lineman.phone")}: {localizeNumerals(feeder.lineman.phone, lang)}
          </p>
        </div>
        {showBell && <BellToggle feederId={feeder.id} feederName={feeder.name} />}
      </div>
    </article>
  );
}
