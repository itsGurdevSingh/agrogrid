"use client";

import { MakeUpPowerIcon } from "@/components/icons";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { formatRemaining, localizeNumerals, remainingTime } from "@/lib/clock";
import type { CompensationWindow, FeederStatus } from "@/lib/types";

export interface DrawerStatusBlockProps {
  status: FeederStatus | undefined;
  /** Current simulated time (epoch ms), or null before hydration. */
  nowMs: number | null;
  queuePosition?: number;
  /** The feeder's current or next 8-hour block; undefined on a rest day. */
  blockWindow?: { startMs: number; endMs: number };
  /** End of the current block (ACTIVE countdown target). */
  activeEndMs?: number;
  /** Start of the next turn (QUEUED countdown target). */
  nextStartMs?: number;
  compensation?: CompensationWindow;
}

/**
 * Status block of the feeder detail drawer: shift window, countdown or time
 * until start, queue turn, and the make-up window with start, end and
 * duration when one exists. Requirements: 51.1, 51.2
 */
export function DrawerStatusBlock({
  status,
  nowMs,
  queuePosition,
  blockWindow,
  activeEndMs,
  nextStartMs,
  compensation,
}: DrawerStatusBlockProps) {
  const { lang, t } = useLanguage();
  const { formatTime, formatDuration } = useFormatTime();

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

  const windowText = blockWindow
    ? `${formatTime(blockWindow.startMs)} - ${formatTime(blockWindow.endMs)}`
    : t("time.placeholder");

  const countdown =
    timerLabel !== null && targetMs !== undefined
      ? `${timerLabel} ${
          nowMs === null
            ? t("time.placeholder")
            : formatRemaining(remainingTime(nowMs, targetMs), lang)
        }`
      : null;

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-labelledby="feeder-drawer-status"
        data-testid="drawer-status-block"
        className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface p-4 md:p-5"
      >
        <h3 id="feeder-drawer-status" className="text-base font-semibold">
          {t("drawer.status")}
        </h3>
        <p
          data-testid="drawer-window"
          className="min-w-0 break-words text-xl font-semibold tabular-nums"
        >
          {windowText}
        </p>
        {countdown !== null && (
          <p
            data-testid="drawer-countdown"
            className="min-w-0 break-words text-[15px] font-semibold tabular-nums text-muted"
          >
            {countdown}
          </p>
        )}
        {queuePosition !== undefined && (
          <p
            data-testid="drawer-turn"
            className="min-w-0 break-words text-sm tabular-nums text-muted"
          >
            {t("feeder.turn", { n: localizeNumerals(String(queuePosition), lang) })}
          </p>
        )}
      </section>

      {compensation && (
        <section
          aria-labelledby="feeder-drawer-makeup"
          data-testid="drawer-makeup-block"
          className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface p-4 md:p-5"
        >
          <h3
            id="feeder-drawer-makeup"
            className="inline-flex items-center gap-2 text-base font-semibold"
          >
            <MakeUpPowerIcon size={20} aria-hidden="true" />
            <span>{t("feeder.makeUp")}</span>
          </h3>
          <p
            data-testid="drawer-makeup-window"
            className="min-w-0 break-words text-[15px] font-semibold tabular-nums"
          >
            {t("feeder.compensationFrom", {
              start: formatTime(compensation.startMs),
              end: formatTime(compensation.endMs),
            })}
          </p>
          <p
            data-testid="drawer-makeup-duration"
            className="text-sm tabular-nums text-muted"
          >
            {formatDuration(compensation.durationMin)}
          </p>
        </section>
      )}
    </div>
  );
}
