"use client";

import { useState, useSyncExternalStore, type MouseEvent } from "react";
import { MapPinIcon } from "@/components/icons";
import { useLanguage } from "@/hooks/useLanguage";
import type { FeederId, LocalizedName } from "@/lib/types";
import { addFeeder, getServerWatchlist, getWatchlist, subscribeWatchlist } from "@/store/watchlistStore";

interface PinButtonProps {
  feederId: FeederId;
  feederName: LocalizedName;
  /**
   * Overrides the pinned state (for example a map given its own watchlist).
   * Defaults to the saved watchlist.
   */
  pinned?: boolean;
  /**
   * Called on tap instead of saving directly, so the parent can save and show
   * its own notice. Without it the button saves and shows a short message.
   */
  onPin?: (feederId: FeederId) => void;
}

/**
 * One-tap "Pin to My Feeders" with no confirmation step. Shows a pinned state
 * with label and icon. Tapping an already pinned feeder reports that it is
 * already saved and changes nothing. 48x48 minimum touch target.
 */
export function PinButton({ feederId, feederName, pinned, onPin }: PinButtonProps) {
  const { lang, t } = useLanguage();
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlist, getServerWatchlist);
  const [message, setMessage] = useState<string | null>(null);
  const isPinned = pinned ?? watchlist.includes(feederId);
  const name = feederName[lang];
  const label = t(isPinned ? "pin.pinned.aria" : "pin.pin.aria", { feeder: name });

  const handleClick = (e: MouseEvent<HTMLButtonElement>): void => {
    e.stopPropagation();
    if (onPin) {
      onPin(feederId);
      return;
    }
    const { alreadyPresent } = addFeeder(feederId);
    setMessage(t(alreadyPresent ? "watchlist.alreadySaved" : "watchlist.added", { feeder: name }));
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={isPinned}
        aria-label={label}
        title={label}
        className={`inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-lg border-2 px-3 text-lg font-bold ${
          isPinned
            ? "border-accent bg-accent text-on-accent"
            : "border-accent bg-surface text-accent"
        }`}
      >
        <span aria-hidden="true" className="inline-flex">
          <MapPinIcon size={24} fill={isPinned ? "currentColor" : "none"} />
        </span>
        <span>{t(isPinned ? "pin.pinned" : "pin.pin")}</span>
      </button>
      {message && (
        <p role="status" className="basis-full text-base font-semibold">
          {message}
        </p>
      )}
    </>
  );
}
