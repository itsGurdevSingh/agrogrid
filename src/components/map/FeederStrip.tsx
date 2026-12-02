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
import { zoneBounds } from "@/lib/geo";
import type { FeederId, FeederStatus } from "@/lib/types";
import type { MapFeederItem, MapHandle } from "./types";

const STATUS_STYLE: Record<FeederStatus, { dot: string; Icon: ComponentType<IconProps> }> = {
  ACTIVE: { dot: "bg-dot-active", Icon: StatusActiveIcon },
  QUEUED: { dot: "bg-dot-queued", Icon: StatusQueuedIcon },
  FAULT: { dot: "bg-dot-fault", Icon: StatusFaultIcon },
  COMPENSATION: { dot: "bg-dot-compensation", Icon: StatusCompensationIcon },
};

export interface FeederStripProps {
  items: MapFeederItem[];
  /** Map handle; the strip calls `fitBounds` with the feeder's zone bounds. */
  handle: MapHandle | null;
  selectedFeederId?: FeederId | null;
  /** Called after a chip is activated, for example to mark the feeder selected. */
  onSelect?: (feederId: FeederId) => void;
  className?: string;
}

/**
 * One 48px button per feeder in queue order. Horizontal scroll row below `md`,
 * vertical list on the side from `lg`. Activating a button zooms the map to
 * that feeder's zone.
 */
export function FeederStrip({
  items,
  handle,
  selectedFeederId = null,
  onSelect,
  className = "",
}: FeederStripProps) {
  const { t, lang } = useLanguage();
  const ordered = [...items].sort((a, b) => a.queuePosition - b.queuePosition);

  return (
    <nav
      aria-label={t("map.feederStrip")}
      className={`absolute inset-x-0 bottom-16 z-(--z-map-chrome) flex gap-2 overflow-x-auto px-3 lg:inset-x-auto lg:right-3 lg:top-20 lg:bottom-12 lg:w-52 lg:flex-col lg:overflow-x-visible lg:overflow-y-auto lg:px-0 ${className}`}
    >
      {ordered.map(({ feeder, status }) => {
        const { dot, Icon } = STATUS_STYLE[status];
        const selected = feeder.id === selectedFeederId;
        const name = feeder.name[lang];
        return (
          <button
            key={feeder.id}
            type="button"
            data-status={status}
            aria-pressed={selected}
            onClick={() => {
              const bounds = zoneBounds(feeder);
              if (bounds) handle?.fitBounds(bounds);
              onSelect?.(feeder.id);
            }}
            className={`inline-flex min-h-12 min-w-12 shrink-0 items-center gap-2 rounded-lg border bg-surface px-3 text-left text-sm font-semibold tabular-nums text-foreground hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-foreground lg:w-full ${
              selected ? "border-foreground" : "border-border"
            }`}
          >
            <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
            <span aria-hidden="true" className="inline-flex shrink-0">
              <Icon size={20} />
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate whitespace-nowrap">{name}</span>
              <span className="truncate whitespace-nowrap text-xs font-normal text-muted">
                {t(`status.${status}`)}
              </span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}
