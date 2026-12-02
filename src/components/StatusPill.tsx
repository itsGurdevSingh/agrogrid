"use client";

import type { ComponentType } from "react";
import {
  StatusActiveIcon,
  StatusCompensationIcon,
  StatusFaultIcon,
  StatusQueuedIcon,
  type IconProps,
} from "@/components/icons";
import { useLanguage } from "@/hooks/useLanguage";
import type { FeederStatus } from "@/lib/types";

interface StatusStyle {
  /** Tailwind class for the 8px dot; the only place status color appears. */
  dotClassName: string;
  Icon: ComponentType<IconProps>;
}

const STYLES: Record<FeederStatus, StatusStyle> = {
  ACTIVE: { dotClassName: "bg-dot-active", Icon: StatusActiveIcon },
  QUEUED: { dotClassName: "bg-dot-queued", Icon: StatusQueuedIcon },
  FAULT: { dotClassName: "bg-dot-fault", Icon: StatusFaultIcon },
  COMPENSATION: { dotClassName: "bg-dot-compensation", Icon: StatusCompensationIcon },
};

/**
 * Monochrome feeder status pill: 8px colored dot, status icon and text label,
 * so status is never conveyed by color alone.
 */
export function StatusPill({ status }: { status: FeederStatus }) {
  const { t } = useLanguage();
  const { dotClassName, Icon } = STYLES[status];
  return (
    <span
      data-status={status}
      className="inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-surface-2 px-3 text-base font-semibold text-foreground"
    >
      <span
        aria-hidden="true"
        data-testid="status-dot"
        className={`h-2 w-2 shrink-0 rounded-full ${dotClassName}`}
      />
      <span aria-hidden="true" data-testid="status-icon" className="inline-flex">
        <Icon size={20} />
      </span>
      <span>{t(`status.${status}`)}</span>
    </span>
  );
}
