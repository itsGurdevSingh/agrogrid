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
  /** Distinct theme-aware color per status; icon and label carry meaning without color. */
  className: string;
  Icon: ComponentType<IconProps>;
}

const STYLES: Record<FeederStatus, StatusStyle> = {
  ACTIVE: { className: "text-status-active", Icon: StatusActiveIcon },
  QUEUED: { className: "text-status-queued", Icon: StatusQueuedIcon },
  FAULT: { className: "text-status-fault", Icon: StatusFaultIcon },
  COMPENSATION: { className: "text-status-compensation", Icon: StatusCompensationIcon },
};

/** Feeder status pill: distinct color plus icon plus text label. */
export function StatusBadge({ status }: { status: FeederStatus }) {
  const { t } = useLanguage();
  const { className, Icon } = STYLES[status];
  return (
    <span
      data-status={status}
      className={`inline-flex items-center gap-1.5 rounded-full border-2 border-current bg-surface px-3 py-0.5 text-base font-bold ${className}`}
    >
      <span aria-hidden="true" data-testid="status-icon" className="inline-flex">
        <Icon size={20} />
      </span>
      <span>{t(`status.${status}`)}</span>
    </span>
  );
}
