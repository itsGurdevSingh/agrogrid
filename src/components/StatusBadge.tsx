"use client";

import { useLanguage } from "@/hooks/useLanguage";
import type { FeederStatus } from "@/lib/types";

interface StatusStyle {
  /** Distinct color per status; icon and label carry meaning without color. */
  className: string;
  icon: string;
}

const STYLES: Record<FeederStatus, StatusStyle> = {
  ACTIVE: { className: "border-green-400 bg-green-950 text-green-300", icon: "⚡" },
  QUEUED: { className: "border-sky-400 bg-sky-950 text-sky-300", icon: "⏳" },
  FAULT: { className: "border-red-400 bg-red-950 text-red-300", icon: "⚠" },
  COMPENSATION: { className: "border-fuchsia-400 bg-fuchsia-950 text-fuchsia-300", icon: "↻" },
};

/** Feeder status: distinct color plus icon plus text label. */
export function StatusBadge({ status }: { status: FeederStatus }) {
  const { t } = useLanguage();
  const style = STYLES[status];
  return (
    <span
      data-status={status}
      className={`inline-flex min-h-10 items-center gap-2 rounded-lg border-2 px-3 text-lg font-bold ${style.className}`}
    >
      <span aria-hidden="true" data-testid="status-icon">
        {style.icon}
      </span>
      <span>{t(`status.${status}`)}</span>
    </span>
  );
}
