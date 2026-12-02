"use client";

import { BellToggle } from "@/components/BellToggle";
import { StatusPill } from "@/components/StatusPill";
import { useLanguage } from "@/hooks/useLanguage";
import { localizeNumerals } from "@/lib/clock";
import type { FeederId } from "@/lib/types";
import type { MapFeederItem } from "./types";

export interface LocateCardProps {
  /** True while the browser is resolving the position. */
  locating: boolean;
  /** True when permission was denied or the position is unavailable. */
  failed: boolean;
  /** True while the next map tap will place a simulated pin. */
  armed: boolean;
  /** The feeder identified for the current You_Marker, if any. */
  result: { item: MapFeederItem; nearest: boolean } | null;
  saved: boolean;
  onSimulate: () => void;
  onPin: (feederId: FeederId) => void;
  className?: string;
}

/** Compact floating card for Locate Me progress, failure and the identified feeder. */
export function LocateCard({
  locating,
  failed,
  armed,
  result,
  saved,
  onSimulate,
  onPin,
  className = "",
}: LocateCardProps) {
  const { lang, t } = useLanguage();
  if (!locating && !failed && !armed && !result) return null;

  const feeder = result?.item.feeder;
  const name = feeder?.name[lang] ?? "";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`space-y-2 rounded-xl border border-border bg-surface/95 p-3 text-base text-foreground ${className}`}
    >
      {locating && <p className="font-semibold">{t("locate.finding")}</p>}

      {failed && (
        <>
          <p className="font-semibold text-foreground">{t("locate.unavailable")}</p>
          <button
            type="button"
            onClick={onSimulate}
            aria-pressed={armed}
            className="min-h-12 w-full rounded-lg border border-foreground bg-surface px-3 text-[15px] font-semibold text-foreground"
          >
            {t("locate.simulate")}
          </button>
        </>
      )}

      {armed && <p className="font-semibold">{t("locate.simulate.hint")}</p>}

      {result && feeder && (
        <>
          <p className="text-base font-semibold">
            {t(result.nearest ? "locate.nearest" : "locate.covering", { feeder: name })}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-muted">{t("locate.result.status")}:</span>
            <StatusPill status={result.item.status} />
            <span>
              <span className="text-muted">{t("locate.result.queue")}: </span>
              <span className="font-bold tabular-nums">{localizeNumerals(String(result.item.queuePosition), lang)}</span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {saved ? (
              <p className="min-h-12 content-center font-bold text-foreground">{t("zone.pinned")}</p>
            ) : (
              <button
                type="button"
                onClick={() => onPin(feeder.id)}
                aria-label={t("zone.pin.aria", { feeder: name })}
                className="min-h-12 min-w-12 rounded-lg border border-foreground bg-surface px-3 text-[15px] font-semibold text-foreground"
              >
                {t("zone.pin")}
              </button>
            )}
            <BellToggle feederId={feeder.id} feederName={feeder.name} />
          </div>
        </>
      )}
    </div>
  );
}
