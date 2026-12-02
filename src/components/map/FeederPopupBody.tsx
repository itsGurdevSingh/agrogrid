"use client";

import { BellToggle } from "@/components/BellToggle";
import { PinButton } from "@/components/PinButton";
import { StatusBadge } from "@/components/StatusBadge";
import { ZoomToFeederButton } from "@/components/ZoomToFeederButton";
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
}

/** Feeder details with zoom, alert bell and one-tap pin. Used in popups and the list fallback. */
export function FeederPopupBody({ item, saved, onPin, onZoom }: FeederPopupBodyProps) {
  const { lang, t } = useLanguage();
  const { formatTime } = useFormatTime();
  const { feeder } = item;
  const name = feeder.name[lang];

  return (
    <div className="min-w-56 space-y-2 text-base text-foreground">
      <h3 className="text-xl font-bold">{name}</h3>
      <div className="flex items-center gap-2">
        <span className="text-muted">{t("map.popup.status")}:</span>
        <StatusBadge status={item.status} />
      </div>
      <p>
        <span className="text-muted">{t("map.popup.queue")}: </span>
        <span className="font-bold">{localizeNumerals(String(item.queuePosition), lang)}</span>
      </p>
      <p>
        <span className="text-muted">{t("map.popup.projectedStart")}: </span>
        <span className="font-bold">{formatTime(item.projectedStartMs)}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {onZoom && <ZoomToFeederButton feederId={feeder.id} feederName={feeder.name} onZoom={onZoom} />}
        <BellToggle feederId={feeder.id} feederName={feeder.name} />
        <PinButton feederId={feeder.id} feederName={feeder.name} pinned={saved} onPin={onPin} />
      </div>
    </div>
  );
}
