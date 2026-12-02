"use client";

import { useState } from "react";
import { BellToggle } from "@/components/BellToggle";
import { StatusBadge } from "@/components/StatusBadge";
import { useLanguage } from "@/hooks/useLanguage";
import { formatTimeHHMM, localizeNumerals } from "@/lib/clock";
import type { FeederId } from "@/lib/types";
import type { MapFeederItem } from "./types";

interface FeederPopupBodyProps {
  item: MapFeederItem;
  saved: boolean;
  onPin?: (feederId: FeederId) => void;
}

/** Feeder details, alert bell and pin-with-confirmation. Used in popups and the list fallback. */
export function FeederPopupBody({ item, saved, onPin }: FeederPopupBodyProps) {
  const { lang, t } = useLanguage();
  const [confirming, setConfirming] = useState(false);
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
        <span className="font-bold">{formatTimeHHMM(item.projectedStartMs, lang)}</span>
      </p>
      <BellToggle feederId={feeder.id} feederName={feeder.name} />

      {onPin &&
        (saved ? (
          <p className="font-bold text-accent">{t("map.popup.saved")}</p>
        ) : confirming ? (
          <div role="group" aria-label={t("watchlist.pin.confirm", { feeder: name })} className="space-y-2">
            <p className="font-semibold">{t("watchlist.pin.confirm", { feeder: name })}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirming(false);
                  onPin(feeder.id);
                }}
                className="min-h-12 min-w-12 flex-1 rounded-lg border-2 border-accent bg-accent px-3 text-lg font-bold text-background"
              >
                {t("common.confirm")}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="min-h-12 min-w-12 flex-1 rounded-lg border-2 border-border bg-surface px-3 text-lg font-bold text-foreground"
              >
                {t("common.cancel")}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="min-h-12 w-full rounded-lg border-2 border-accent bg-surface px-3 text-lg font-bold text-accent"
          >
            {t("map.popup.pinAction")}
          </button>
        ))}
    </div>
  );
}
