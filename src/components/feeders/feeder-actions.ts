"use client";

import type { FeederId } from "@/lib/types";
import { getMainFeeder, setMainFeeder } from "@/store/mainFeederStore";
import { isSubscribed, toggleFeederSubscription } from "@/store/subscriptionStore";
import { addFeeder, removeFeeder } from "@/store/watchlistStore";

/** Follows a feeder and turns its alerts on (alerts only exist for followed feeders). */
export function followFeeder(id: FeederId): void {
  addFeeder(id);
  if (!isSubscribed(id)) toggleFeederSubscription(id);
}

/** Unfollows a feeder: alerts off, and it stops being the main feeder. */
export function unfollowFeeder(id: FeederId): void {
  removeFeeder(id);
  if (isSubscribed(id)) toggleFeederSubscription(id);
  if (getMainFeeder() === id) setMainFeeder(null);
}
