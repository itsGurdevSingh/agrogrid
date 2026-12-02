"use client";

import { useState } from "react";
import { BellToggle } from "@/components/BellToggle";
import { ContactSheet } from "@/components/ContactSheet";
import { ListIcon, MakeUpPowerIcon } from "@/components/icons";
import { PinButton } from "@/components/PinButton";
import { StatusPill } from "@/components/StatusPill";
import { useLanguage } from "@/hooks/useLanguage";
import { useFormatTime } from "@/hooks/useFormatTime";
import { formatRemaining, localizeNumerals, remainingTime } from "@/lib/clock";
import type {
  CompensationWindow,
  Feeder,
  FeederId,
  FeederStatus,
} from "@/lib/types";

const BLOCK_MS = 8 * 60 * 60 * 1000;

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
  /** Short fault text for the bottom row when status is FAULT. */
  faultSummary?: string;
  /** Hide the bell, e.g. where the parent places its own. */
  showBell?: boolean;
  /** Hide the Contact Lineman button and sheet. Defaults to true. */
  showContact?: boolean;
  /** Show the one-tap Pin to My Feeders button. Defaults to true. */
  showPin?: boolean;
  /** Parent handler for pinning (to show its own notice). Defaults to saving directly. */
  onPin?: (feederId: FeederId) => void;
  /** @deprecated Zoom moved to the map FeederStrip; accepted and ignored. */
  onZoom?: (feederId: FeederId) => void;
  /** When set, shows a "View details" button that opens the detail drawer. */
  onSelect?: (feederId: FeederId) => void;
}

/**
 * Fixed-height, three-row feeder card.
 * Top: name and transformer id | status pill, pin, bell.
 * Middle: large shift window and countdown (or make-up badge).
 * Bottom: turn and lineman name (or fault summary) | Details, Contact Lineman.
 * Report issue lives in the detail drawer. The phone number lives only in
 * ContactSheet. Long text wraps to two lines so the height never changes.
 */
export function FeederCard({
  feeder,
  status,
  nowMs,
  queuePosition,
  activeEndMs,
  nextStartMs,
  compensation,
  faultSummary,
  showBell = true,
  showContact = true,
  showPin = true,
  onPin,
  onSelect,
}: FeederCardProps) {
  const { lang, t } = useLanguage();
  const { formatTime } = useFormatTime();
  const [contactOpen, setContactOpen] = useState(false);

  let timerLabel: string | null = null;
  let targetMs: number | undefined;
  let windowStart: number | undefined;
  let windowEnd: number | undefined;
  if (status === "ACTIVE") {
    timerLabel = t("feeder.timer.left");
    targetMs = activeEndMs;
    if (activeEndMs !== undefined) {
      windowStart = activeEndMs - BLOCK_MS;
      windowEnd = activeEndMs;
    }
  } else if (status === "COMPENSATION") {
    timerLabel = t("feeder.timer.makeUpLeft");
    targetMs = compensation?.endMs;
    windowStart = compensation?.startMs;
    windowEnd = compensation?.endMs;
  } else if (status === "QUEUED") {
    timerLabel = t("feeder.timer.startsIn");
    targetMs = nextStartMs;
    if (nextStartMs !== undefined) {
      windowStart = nextStartMs;
      windowEnd = nextStartMs + BLOCK_MS;
    }
  }

  const windowText =
    windowStart !== undefined && windowEnd !== undefined
      ? `${formatTime(windowStart)} - ${formatTime(windowEnd)}`
      : t("time.placeholder");

  const countdown =
    timerLabel !== null && targetMs !== undefined
      ? `${timerLabel} ${
          nowMs === null
            ? t("time.placeholder")
            : formatRemaining(remainingTime(nowMs, targetMs), lang)
        }`
      : null;

  const turnText =
    queuePosition !== undefined
      ? t("feeder.turn", { n: localizeNumerals(String(queuePosition), lang) })
      : null;
  const bottomText =
    status === "FAULT" && faultSummary
      ? faultSummary
      : [turnText, feeder.lineman.name].filter(Boolean).join(" · ");

  const buttonClass =
    "inline-flex min-h-12 min-w-12 items-center justify-center whitespace-nowrap rounded-lg border px-2 text-sm font-semibold @lg:shrink-0 @lg:px-3";

  return (
    <div className="@container">
      <article
        aria-label={feeder.name[lang]}
        data-status={status}
        className="flex h-64 flex-col @lg:h-[14rem] justify-between overflow-hidden rounded-lg border border-border bg-surface p-4 md:p-5"
      >
        <div className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 @lg:flex @lg:justify-between">
          <div className="min-w-0 @lg:flex-1">
            <h3 className="truncate text-base font-semibold leading-tight">
              {feeder.name[lang]}
            </h3>
            <p className="truncate text-sm leading-tight text-muted">
              {t("icon.transformer")} {feeder.transformers[0]?.id ?? ""}
            </p>
          </div>
          <div className="order-last col-span-3 justify-self-start @lg:order-none @lg:col-span-1">
            <StatusPill status={status} />
          </div>
          {showPin && (
            <PinButton
              compact
              feederId={feeder.id}
              feederName={feeder.name}
              onPin={onPin}
            />
          )}
          {showBell && (
            <BellToggle compact feederId={feeder.id} feederName={feeder.name} />
          )}
        </div>

        <div
          className={`flex min-h-12 min-w-0 justify-center gap-0 ${
            status === "COMPENSATION"
              ? "items-center justify-between gap-2"
              : "flex-col @lg:flex-row @lg:items-center @lg:justify-between @lg:gap-2"
          }`}
        >
          <p
            data-testid="feeder-window"
            className="min-w-0 truncate text-lg font-semibold tabular-nums leading-tight @lg:text-xl"
          >
            {windowText}
          </p>
          {status === "COMPENSATION" ? (
            <span
              data-testid="feeder-compensation"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface-2 px-2 py-0.5 text-sm font-semibold @lg:px-3"
            >
              <MakeUpPowerIcon size={20} aria-hidden="true" />
              <span>{t("feeder.makeUp")}</span>
            </span>
          ) : (
            countdown !== null && (
              <p
                data-testid="feeder-timer"
                aria-live="off"
                className="min-w-0 shrink truncate text-sm font-semibold tabular-nums text-muted"
              >
                {countdown}
              </p>
            )
          )}
        </div>

        <div className="flex min-h-12 items-center justify-between gap-2">
          <p
            data-testid="feeder-turn"
            className="min-w-0 flex-1 break-words text-sm leading-tight tabular-nums text-muted line-clamp-2"
          >
            {bottomText}
          </p>
          {onSelect && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(feeder.id);
              }}
              aria-label={t("feeder.details.aria", {
                feeder: feeder.name[lang],
              })}
              className={`${buttonClass} border-muted bg-surface text-foreground`}
            >
              <span className="@lg:hidden" aria-hidden="true">
                <ListIcon size={24} />
              </span>
              <span className="sr-only @lg:not-sr-only">
                {t("feeder.details")}
              </span>
            </button>
          )}
          {showContact && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setContactOpen(true);
              }}
              className={`${buttonClass} border-primary bg-primary text-on-primary`}
            >
              {t("contact.button")}
            </button>
          )}
        </div>

        {showContact && (
          // The sheet is portaled, but React still bubbles its events to ancestors.
          <div className="contents" onClick={(e) => e.stopPropagation()}>
            <ContactSheet
              open={contactOpen}
              onClose={() => setContactOpen(false)}
              name={feeder.lineman.name}
              phone={feeder.lineman.phone}
            />
          </div>
        )}
      </article>
    </div>
  );
}
