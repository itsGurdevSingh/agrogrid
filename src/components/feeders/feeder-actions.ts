"use client";

import type { FeederId } from "@/lib/types";
import { isSubscribed, toggleFeederSubscription } from "@/store/subscriptionStore";
import { addFeeder, removeFeeder } from "@/store/watchlistStore";

/** Follows a feeder and turns its alerts on (alerts only exist for followed feeders). */
export function followFeeder(id: FeederId): void {
  addFeeder(id);
  if (!isSubscribed(id)) toggleFeederSubscription(id);
}

/** Unfollows a feeder and turns its alerts off. */
export function unfollowFeeder(id: FeederId): void {
  removeFeeder(id);
  if (isSubscribed(id)) toggleFeederSubscription(id);
}

