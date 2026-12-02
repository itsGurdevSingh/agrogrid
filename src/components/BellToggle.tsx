"use client";

import { useSyncExternalStore } from "react";
import { BellIcon } from "@/components/icons";
import { useLanguage } from "@/hooks/useLanguage";
import type { FeederId, LocalizedName } from "@/lib/types";
import {
  getServerSubscriptions,
  getSubscriptions,
  subscribeSubscriptions,
  toggleFeederSubscription,
} from "@/store/subscriptionStore";

interface BellToggleProps {
  feederId: FeederId;
  feederName: LocalizedName;
}

/** Per-feeder alert bell. 48x48 minimum touch target, state in the label. */
export function BellToggle({ feederId, feederName }: BellToggleProps) {
  const { lang, t } = useLanguage();
  const subs = useSyncExternalStore(subscribeSubscriptions, getSubscriptions, getServerSubscriptions);
  const on = subs.has(feederId);
  const label = t(on ? "bell.label.on" : "bell.label.off", { feeder: feederName[lang] });
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        toggleFeederSubscription(feederId);
      }}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={`inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-lg border-2 px-3 text-lg font-bold ${
        on
          ? "border-accent bg-accent text-on-accent"
          : "border-border bg-surface text-foreground"
      }`}
    >
      <span aria-hidden="true" data-testid="bell-icon" className="inline-flex">
        <BellIcon size={24} fill={on ? "currentColor" : "none"} />
      </span>
      <span>{t(on ? "bell.subscribed" : "bell.unsubscribed")}</span>
    </button>
  );
}
