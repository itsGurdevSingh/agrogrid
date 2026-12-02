"use client";

import { useMemo, useSyncExternalStore } from "react";
import { type AlertEvent } from "@/lib/alerts";
import { useSubstationId } from "@/hooks/useSelectedSubstation";
import {
  alertsForSubstation,
  getAlerts,
  getServerAlerts,
  subscribeNotifications,
  unreadCountForSubstation,
} from "@/store/notificationStore";

/** Selected substation's alerts (oldest first) and its unread count. */
export function useAlerts(): { alerts: readonly AlertEvent[]; unread: number } {
  const substationId = useSubstationId();
  const all = useSyncExternalStore(subscribeNotifications, getAlerts, getServerAlerts);
  return useMemo(
    () => ({
      alerts: alertsForSubstation(all, substationId),
      unread: unreadCountForSubstation(all, substationId),
    }),
    [all, substationId],
  );
}
