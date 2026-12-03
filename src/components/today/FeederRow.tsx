"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Pill } from "@/components/ui/Pill";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { minutesBetween, type FeederView } from "@/lib/feeder-view";

/** Row shell: title, subtitle, optional pill and chevron. A link or a button. */
export function RowShell({
  title,
  subtitle,
  pill,
  href,
  onClick,
  chevron = true,
  ariaLabel,
}: {
  title: string;
  subtitle?: string;
  pill?: ReactNode;
  href?: string;
  onClick?: () => void;
  chevron?: boolean;
  ariaLabel?: string;
}) {
  const inner = (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-[3px] text-left">
        <span className="t-row break-words text-ink">{title}</span>
        {subtitle !== undefined && <span className="t-small break-words whitespace-pre-line text-muted">{subtitle}</span>}
      </span>
      {pill}
      {chevron && (
        <span aria-hidden="true" className="t-control shrink-0 text-muted">
          ›
        </span>
      )}
    </>
  );
  const cls = "flex min-h-[52px] w-full items-center gap-2.5 text-left";
  if (href !== undefined) {
    return (
      <Link href={href} className={cls} aria-label={ariaLabel}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls} aria-label={ariaLabel}>
      {inner}
    </button>
  );
}

/** Words for a feeder's status pill. Used on rows and the filter. */
export function statusPillText(view: FeederView, t: ReturnType<typeof useLanguage>["t"], nowMs: number): string {
  switch (view.phase) {
    case "ON":
      return t("st.on");
    case "MAKE_UP":
      return t("st.makeUpShort");
    case "CUT_SCHEDULED":
      return t("st.cutShort");
    case "CUT_PERMIT":
      return t("st.permitShort");
    case "FAULT_AHEAD":
    case "FAULT_KNOWN":
    case "FAULT_UNKNOWN":
      return t("st.fault");
    case "OFF":
      return view.nextStartMs !== undefined && minutesBetween(view.nextStartMs, nowMs) <= 60
        ? t("st.upcoming")
        : t("st.off");
  }
}

/**
 * One line for a fault that staff know about before the feeder's turn:
 * whether the repair is expected before the turn, or power may start after it.
 */
export function faultAheadNote(
  view: FeederView,
  t: ReturnType<typeof useLanguage>["t"],
  formatTime: (ms: number) => string,
): string {
  const eta = view.fault?.category === "KNOWN" ? view.fault.etaMs : undefined;
  if (eta === undefined) return t("today.faultAheadUnknown");
  if (view.nextStartMs !== undefined && eta <= view.nextStartMs) return t("today.faultAheadBefore");
  return t("today.faultAheadAfter", { time: formatTime(eta) });
}

/** One-line summary under a feeder name on Today. */
export function useRowSubtitle(): (view: FeederView, nowMs: number) => string {
  const { t } = useLanguage();
  const fmt = useFormatTime();
  return (view, nowMs) => {
    switch (view.phase) {
      case "ON":
        return t("today.powerEndsAt", { time: fmt.formatTime(view.span?.endMs ?? nowMs) });
      case "MAKE_UP":
        return t("today.makeUpEndsAt", { time: fmt.formatTime(view.span?.endMs ?? nowMs) });
      case "CUT_SCHEDULED":
        return t("today.cutBackAt", { time: fmt.formatTime(view.span?.endMs ?? nowMs) });
      case "CUT_PERMIT":
        return t("today.permitBackAt", { time: fmt.formatTime(view.span?.endMs ?? nowMs) });
      case "FAULT_AHEAD": {
        const next =
          view.nextStartMs === undefined
            ? t("today.restDay")
            : t("today.nextScheduledAt", { time: fmt.formatTime(view.nextStartMs) });
        return `${next}\n${faultAheadNote(view, t, fmt.formatTime)}`;
      }
      case "FAULT_KNOWN":
        return t("today.faultBackBy", { time: fmt.formatTime(view.span?.endMs ?? nowMs) });
      case "FAULT_UNKNOWN":
        return t("today.faultNoEstimate");
      case "OFF": {
        if (view.nextStartMs === undefined) return t("today.restDay");
        const minutes = minutesBetween(view.nextStartMs, nowMs);
        if (minutes <= 60) {
          return t("today.startsAtIn", {
            time: fmt.formatTime(view.nextStartMs),
            duration: fmt.formatCountdown(minutes),
          });
        }
        return t("today.nextScheduledAt", { time: fmt.formatTime(view.nextStartMs) });
      }
    }
  };
}

/** Compact followed-feeder row used under "Other followed feeders". */
export function FeederRow({ view, nowMs, chevron = true }: { view: FeederView; nowMs: number; chevron?: boolean }) {
  const { lang, t } = useLanguage();
  const subtitle = useRowSubtitle();
  return (
    <RowShell
      href={`/feeders/${encodeURIComponent(view.feeder.id)}`}
      title={view.feeder.name[lang]}
      subtitle={subtitle(view, nowMs)}
      pill={<Pill>{statusPillText(view, t, nowMs)}</Pill>}
      chevron={chevron}
    />
  );
}





