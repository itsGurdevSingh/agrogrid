import type { ReactNode } from "react";

export interface KpiCardProps {
  /** Short label naming what the card shows. */
  label: string;
  /** Card body. */
  children: ReactNode;
  testId?: string;
}

/** Fixed-height monochrome KPI card with a hairline border. */
export function KpiCard({ label, children, testId }: KpiCardProps) {
  return (
    <div
      data-testid={testId}
      className="flex h-28 min-w-0 flex-col justify-between rounded-lg border border-border bg-surface p-4"
    >
      <p className="truncate text-sm text-muted">{label}</p>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
