"use client";

import Link from "next/link";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import type { FeederView } from "@/lib/feeder-view";
import { rotationDayFor } from "@/lib/schedule-engine";
import { Pill } from "@/components/ui/Pill";
import { faultAheadNote } from "./FeederRow";
import { PowerTimeline } from "./PowerTimeline";

/** "6:00 PM", or "6:00 PM, Fri, 4 Dec" when the instant is not on today's rotation day. */
export function useWhenLabel(nowMs: number): (ms: number) => string {
  const fmt = useFormatTime();
  const today = rotationDayFor(nowMs);
  return (ms: number) =>
    rotationDayFor(ms) === today ? fmt.formatTime(ms) : `${fmt.formatTime(ms)}, ${fmt.formatDay(ms)}`;
}

export interface LivePowerCardProps {
  view: FeederView;
  nowMs: number;
  /** Small label above the feeder name. */
  eyebrow: "main" | "followed";
  /** Tighter padding (24px) when several cards sit side by side. */
  dense?: boolean;
}

/**
 * The dark "live power" card: status, then time, then the next action.
 * Pill, headline and endpoints depend on the feeder's phase.
 */
export function LivePowerCard({ view, nowMs, eyebrow, dense = false }: LivePowerCardProps) {
  const { lang, t } = useLanguage();
  const fmt = useFormatTime();
  const when = useWhenLabel(nowMs);
  const name = view.feeder.name[lang];
  const isFault =
    view.phase === "FAULT_KNOWN" ||
    view.phase === "FAULT_UNKNOWN" ||
    view.phase === "FAULT_AHEAD" ||
    view.phase === "CUT_SCHEDULED" ||
    view.phase === "CUT_PERMIT";

  let pill = t("st.powerOn");
  let headline: string;
  let compact = false;
  let sub: string;
  let left: string | null = null;
  let right: string | null = null;

  switch (view.phase) {
    case "ON":
    case "MAKE_UP": {
      pill = t(view.phase === "ON" ? "st.powerOn" : "st.makeUp");
      headline = fmt.formatCountdown(view.minutesLeft ?? 0);
      const endMs = view.span?.endMs ?? nowMs;
      sub = t(view.phase === "ON" ? "today.powerEndsAt" : "today.makeUpEndsAt", {
        time: fmt.formatTime(endMs),
      });
      if (view.span !== undefined) {
        left = t("today.start", { time: fmt.formatTime(view.span.startMs) });
        right = t("today.end", { time: fmt.formatTime(view.span.endMs) });
      }
      break;
    }
    case "OFF": {
      pill = t("st.powerOff");
      headline = t("today.offTitle");
      compact = true;
      sub =
        view.nextStartMs !== undefined
          ? t("today.nextStartAt", { time: when(view.nextStartMs) })
          : t("today.noShiftToday");
      if (view.offSinceMs !== undefined) left = t("today.offSince", { time: when(view.offSinceMs) });
      if (view.nextStartMs !== undefined) right = t("today.nextStart", { time: when(view.nextStartMs) });
      break;
    }
    case "CUT_SCHEDULED":
    case "CUT_PERMIT": {
      const permit = view.phase === "CUT_PERMIT";
      pill = t(permit ? "st.permitWork" : "st.scheduledCut");
      headline = fmt.formatCountdown(view.minutesLeft ?? 0);
      const afterMin =
        view.span !== undefined && view.blockWindow !== undefined
          ? Math.max(0, Math.round((view.blockWindow.endMs - view.span.endMs) / 60_000))
          : 0;
      const duration = fmt.formatCountdown(afterMin);
      if (permit) sub = afterMin > 0 ? t("today.untilWorkEndsAfter", { duration }) : t("today.untilWorkEnds");
      else sub = afterMin > 0 ? t("today.untilReturnsAfter", { duration }) : t("today.untilReturns");
      const w = view.blockWindow ?? view.span;
      if (w !== undefined) {
        left = t("today.start", { time: fmt.formatTime(w.startMs) });
        right = t("today.end", { time: fmt.formatTime(w.endMs) });
      }
      break;
    }
    case "FAULT_AHEAD": {
      pill = t("st.faultReported");
      headline = t("today.mayBeLate");
      compact = true;
      sub = faultAheadNote(view, t, fmt.formatTime);
      if (view.nextStartMs !== undefined) right = t("today.nextStart", { time: when(view.nextStartMs) });
      break;
    }
    case "FAULT_KNOWN": {
      pill = t("st.faultReported");
      headline = fmt.formatCountdown(view.minutesLeft ?? 0);
      const afterMin =
        view.span !== undefined && view.blockWindow !== undefined
          ? Math.max(0, Math.round((view.blockWindow.endMs - view.span.endMs) / 60_000))
          : 0;
      sub =
        afterMin > 0
          ? t("today.untilReturnsAfterFault", { duration: fmt.formatCountdown(afterMin) })
          : t("today.untilReturns");
      const w = view.blockWindow ?? view.span;
      if (w !== undefined) {
        left = t("today.start", { time: fmt.formatTime(w.startMs) });
        right = t("today.end", { time: fmt.formatTime(w.endMs) });
      }
      break;
    }
    case "FAULT_UNKNOWN": {
      pill = t("st.faultReported");
      headline = t("today.faultTitle");
      compact = true;
      sub = t("today.restorationUnknown");
      if (view.fault !== undefined) {
        left = t("today.cutFrom", { time: when(view.fault.outageStartMs) });
      }
      break;
    }
  }

  const href = isFault ? `/faults/${encodeURIComponent(view.feeder.id)}` : `/feeders/${encodeURIComponent(view.feeder.id)}`;

  return (
    <section
      aria-label={name}
      className={`flex min-w-0 flex-col gap-3 rounded-2xl border border-hero-edge bg-hero p-5 text-hero-ink md:gap-4 ${dense ? "md:p-6" : "md:p-7"}`}
    >
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <p className="t-label text-hero-muted">
            {t(eyebrow === "main" ? "today.mainFeeder" : "today.followedFeeder")}
          </p>
          <p className="t-row min-w-0 break-words text-hero-ink">{name}</p>
        </div>
        <Pill tone="hero">{pill}</Pill>
      </div>

      <div className="flex min-w-0 flex-col gap-px">
        <p
          className={`min-w-0 break-words ${compact ? "t-headline" : "t-display"} text-hero-ink`}
          aria-live="off"
        >
          {headline}
        </p>
        <p className="t-body text-hero-muted">{sub}</p>
      </div>

      <div className="flex flex-col gap-2">
        <PowerTimeline view={view} nowMs={nowMs} label={t("today.progressLabel")} />
        {(left !== null || right !== null) && (
          <div className="t-label flex flex-wrap items-center justify-between gap-x-3 gap-y-1 whitespace-pre-wrap text-hero-muted">
            <span>{left ?? ""}</span>
            <span>{right ?? ""}</span>
          </div>
        )}
      </div>

      <Link href={href} className="t-control flex min-h-11 items-center rounded-lg text-hero-ink">
        {t(isFault ? "today.faultDetails" : "today.feederDetails")}
      </Link>
    </section>
  );
}








