"use client";

import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import type { FeederId, FeederStatus } from "@/lib/types";
import type { TranslationKey } from "@/lib/translate";
import type { MapFeederItem } from "./types";

interface FeederPopupBodyProps {
  item: MapFeederItem;
  saved: boolean;
  /** Called when the Details button is pressed. The button is hidden without it. */
  onDetails?: (feederId: FeederId) => void;
  /** Kept for the list fallback; the Mono map only links to the detail page. */
  onPin?: (feederId: FeederId) => void;
  onZoom?: (feederId: FeederId) => void;
}

const STATUS_KEY: Record<FeederStatus, TranslationKey> = {
  ACTIVE: "st.powerOn",
  QUEUED: "st.powerOff",
  FAULT: "st.faultReported",
  COMPENSATION: "st.makeUp",
};

/** Short feeder summary shown in map popups and in the list fallback. */
export function FeederPopupBody({ item, saved, onDetails }: FeederPopupBodyProps) {
  const { lang, t } = useLanguage();
  const { formatTime } = useFormatTime();
  const { feeder } = item;

  return (
    <div className="flex min-w-48 flex-col gap-2 text-ink">
      <h3 className="t-row break-words">{feeder.name[lang]}</h3>
      <p className="t-small text-muted">{t(STATUS_KEY[item.status])}</p>
      <p className="t-small text-muted">
        {t("today.nextStart", { time: formatTime(item.projectedStartMs) })}
      </p>
      {saved && <p className="t-label text-muted">{t("setup.following")}</p>}
      {onDetails && (
        <button
          type="button"
          onClick={() => onDetails(feeder.id)}
          className="t-control inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-ink px-4 text-on-ink"
        >
          {t("page.detail")}
        </button>
      )}
    </div>
  );
}

