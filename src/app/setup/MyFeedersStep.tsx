"use client";

import { useSyncExternalStore } from "react";
import { BellIcon } from "@/components/icons";
import { StatusPill } from "@/components/StatusPill";
import { useLanguage } from "@/hooks/useLanguage";
import { useSubstation } from "@/hooks/useSubstation";
import { computeNow } from "@/lib/clock";
import { DEFAULT_SUBSTATION_ID, getSubstation } from "@/lib/seed";
import type { FeederId, FeederStatus } from "@/lib/types";
import { requestWebNotificationPermission } from "@/store/notificationStore";
import {
  getServerSubscriptions,
  getSubscriptions,
  subscribeSubscriptions,
  toggleFeederSubscription,
} from "@/store/subscriptionStore";
import { getEffectiveStatuses } from "@/store/substationStore";
import {
  addFeeder,
  getServerWatchlist,
  getWatchlist,
  removeFeeder,
  subscribeWatchlist,
} from "@/store/watchlistStore";
import type { SetupStepProps } from "./types";

const TICK_MS = 5000;

function subscribeTick(listener: () => void): () => void {
  const timer = setInterval(listener, TICK_MS);
  return () => clearInterval(timer);
}
function getRealNow(): number {
  return Math.floor(Date.now() / 1000) * 1000;
}
function getServerNow(): null {
  return null;
}

/** Setup step 4: optionally mark My feeders and turn on alerts (Requirement 46). */
export function MyFeedersStep({ state, next, headingRef }: SetupStepProps) {
  const { lang, t } = useLanguage();
  const substationId = state.substationId ?? DEFAULT_SUBSTATION_ID;
  const substation = getSubstation(substationId);
  const snapshot = useSubstation(substationId);
  const realNowMs = useSyncExternalStore<number | null>(subscribeTick, getRealNow, getServerNow);
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlist, getServerWatchlist);
  const subs = useSyncExternalStore(subscribeSubscriptions, getSubscriptions, getServerSubscriptions);

  const feeders = substation?.feeders ?? [];
  const statuses: Record<FeederId, FeederStatus> | null =
    realNowMs === null
      ? null
      : getEffectiveStatuses(snapshot, computeNow(snapshot.state.demoClock, realNowMs));

  const anyOn = feeders.some((f) => watchlist.includes(f.id) || subs.has(f.id));

  const togglePin = (id: FeederId, on: boolean): void => {
    if (on) removeFeeder(id);
    else addFeeder(id);
  };

  const toggleBell = (id: FeederId, on: boolean): void => {
    toggleFeederSubscription(id);
    if (!on) void requestWebNotificationPermission();
  };

  const switchClass = (on: boolean): string =>
    `inline-flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-lg border px-3 ${
      on
        ? "border-primary bg-primary text-on-primary"
        : "border-border bg-surface text-foreground hover:bg-surface-2"
    }`;

  return (
    <section className="min-w-0 space-y-6">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="break-words text-xl font-semibold text-foreground outline-none md:text-2xl"
      >
        {t("setup.title.feeders")}
      </h1>

      <ul className="space-y-3">
        {feeders.map((feeder) => {
          const pinned = watchlist.includes(feeder.id);
          const subscribed = subs.has(feeder.id);
          const name = feeder.name[lang];
          const status = statuses?.[feeder.id];
          const pinLabel = t("setup.feeders.supplying.label", { feeder: name });
          const bellLabel = t(subscribed ? "bell.label.on" : "bell.label.off", { feeder: name });
          return (
            <li
              key={feeder.id}
              className="min-w-0 space-y-3 rounded-lg border border-border bg-surface p-4"
            >
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
                <span className="min-w-0 break-words text-[15px] font-semibold text-foreground">
                  {name}
                </span>
                {status !== undefined && <StatusPill status={status} />}
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={pinned}
                  aria-label={pinLabel}
                  onClick={() => togglePin(feeder.id, pinned)}
                  className={`${switchClass(pinned)} min-w-0 flex-1 gap-3 text-left text-[15px] font-semibold`}
                >
                  <span aria-hidden="true" className="min-w-0 break-words">
                    {t("setup.feeders.supplying")}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 rounded-full border ${
                      pinned ? "border-current bg-current" : "border-muted"
                    }`}
                  />
                </button>
                <button
                  type="button"
                  aria-pressed={subscribed}
                  aria-label={bellLabel}
                  title={bellLabel}
                  onClick={() => toggleBell(feeder.id, subscribed)}
                  className={`${switchClass(subscribed)} gap-2 text-[15px] font-semibold`}
                >
                  <span aria-hidden="true" className="inline-flex">
                    <BellIcon size={24} fill={subscribed ? "currentColor" : "none"} />
                  </span>
                  <span aria-hidden="true">
                    {t(subscribed ? "bell.subscribed" : "bell.unsubscribed")}
                  </span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={next}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-primary px-4 text-[15px] font-semibold text-on-primary md:w-auto"
      >
        {t(anyOn ? "setup.done" : "setup.skip")}
      </button>
    </section>
  );
}

export default MyFeedersStep;
