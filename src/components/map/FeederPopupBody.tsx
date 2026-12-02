"use client";

import { BellToggle } from "@/components/BellToggle";
import { SearchIcon } from "@/components/icons";
import { PinButton } from "@/components/PinButton";
import { StatusPill } from "@/components/StatusPill";
import { useLanguage } from "@/hooks/useLanguage";
import { useFormatTime } from "@/hooks/useFormatTime";
import { localizeNumerals } from "@/lib/clock";
import type { FeederId } from "@/lib/types";
import type { MapFeederItem } from "./types";

interface FeederPopupBodyProps {
  item: MapFeederItem;
  saved: boolean;
  /** Called on a one-tap pin, instead of saving directly. */
  onPin?: (feederId: FeederId) => void;
  /** Called when the zoom button is pressed. The button is hidden without it. */
  onZoom?: (feederId: FeederId) => void;
  /** Called when the Details button is pressed. The button is hidden without it. */
  onDetails?: (feederId: FeederId) => void;
}

/** Feeder details with zoom, alert bell and one-tap pin. Used in popups and the list fallback. */
export function FeederPopupBody({ item, saved, onPin, onZoom, onDetails }: FeederPopupBodyProps) {
  const { lang, t } = useLanguage();
  const { formatTime } = useFormatTime();
  const { feeder } = item;
  const name = feeder.name[lang];

  return (
    <div className="min-w-56 space-y-2 text-sm text-foreground">
      <h3 className="text-base font-semibold">{name}</h3>
      <div className="flex items-center gap-2">
        <span className="text-muted">{t("map.popup.status")}:</span>
        <StatusPill status={item.status} />
      </div>
      <p>
        <span className="text-muted">{t("map.popup.queue")}: </span>
        <span className="font-bold tabular-nums">{localizeNumerals(String(item.queuePosition), lang)}</span>
      </p>
      <p>
        <span className="text-muted">{t("map.popup.projectedStart")}: </span>
        <span className="font-bold tabular-nums">{formatTime(item.projectedStartMs)}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {onZoom && (
          <button
            type="button"
            onClick={() => onZoom(feeder.id)}
            aria-label={t("feeder.zoom.aria", { feeder: name })}
            title={t("feeder.zoom.aria", { feeder: name })}
            className="inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-lg border border-border bg-surface-2 px-3 text-base font-semibold text-foreground"
          >
            <span aria-hidden="true" className="inline-flex">
              <SearchIcon size={24} />
            </span>
            <span>{t("feeder.zoom")}</span>
          </button>
        )}
        <BellToggle feederId={feeder.id} feederName={feeder.name} />
        <PinButton feederId={feeder.id} feederName={feeder.name} pinned={saved} onPin={onPin} />
      </div>
      {onDetails && (
        <button
          type="button"
          onClick={() => onDetails(feeder.id)}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-4 text-base font-bold text-on-primary"
        >
          {t("map.details")}
        </button>
      )}
    </div>
  );
}
