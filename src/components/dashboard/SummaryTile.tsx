import type { ReactNode } from "react";

export interface SummaryTileProps {
  /** Decorative icon (no title); the label carries the meaning. */
  icon: ReactNode;
  /** Big number or short value. */
  value: string;
  /** Optional secondary line under the value (e.g. time remaining). */
  detail?: string;
  /** Short plain-word label. */
  label: string;
  /** Text color class for the icon, to keep a distinct color per tile. */
  accentClass?: string;
  testId?: string;
}

/** Compact KPI tile: icon, big value, short label. */
export function SummaryTile({
  icon,
  value,
  detail,
  label,
  accentClass = "text-fg",
  testId,
}: SummaryTileProps) {
  return (
    <div
      data-testid={testId}
      className="flex min-h-[88px] items-center gap-3 rounded-xl border-2 border-border bg-surface p-3"
    >
      <span className={`shrink-0 ${accentClass}`}>{icon}</span>
      <div className="min-w-0">
        <p className="truncate text-3xl font-bold leading-tight tabular-nums">{value}</p>
        {detail !== undefined && (
          <p className="truncate text-base font-semibold tabular-nums">{detail}</p>
        )}
        <p className="text-base text-muted">{label}</p>
      </div>
    </div>
  );
}
