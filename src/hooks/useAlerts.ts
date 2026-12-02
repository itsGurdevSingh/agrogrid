"use client";

import { useSyncExternalStore } from "react";
import { unreadCount, type AlertEvent } from "@/lib/alerts";
import {
  getAlerts,
  getServerAlerts,
  subscribeNotifications,
} from "@/store/notificationStore";

/** Alerts (oldest first) and the unread count. */
export function useAlerts(): { alerts: readonly AlertEvent[]; unread: number } {
  const alerts = useSyncExternalStore(subscribeNotifications, getAlerts, getServerAlerts);
  return { alerts, unread: unreadCount(alerts) };
}
