"use client";

import type { MouseEvent } from "react";
import { SearchIcon } from "@/components/icons";
import { useLanguage } from "@/hooks/useLanguage";
import type { FeederId, LocalizedName } from "@/lib/types";

interface ZoomToFeederButtonProps {
  feederId: FeederId;
  feederName: LocalizedName;
  onZoom: (feederId: FeederId) => void;
}

/** Zoom the map to a feeder's zone. 48x48 minimum touch target. */
export function ZoomToFeederButton({ feederId, feederName, onZoom }: ZoomToFeederButtonProps) {
  const { lang, t } = useLanguage();
  const label = t("feeder.zoom.aria", { feeder: feederName[lang] });
  return (
    <button
      type="button"
      onClick={(e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        onZoom(feederId);
      }}
      aria-label={label}
      title={label}
      className="inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-lg border-2 border-border bg-surface px-3 text-lg font-bold text-foreground"
    >
      <span aria-hidden="true" className="inline-flex">
        <SearchIcon size={24} />
      </span>
      <span>{t("feeder.zoom")}</span>
    </button>
  );
}
