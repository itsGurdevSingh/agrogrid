"use client";

import { useEffect, useState } from "react";
import { useAlerts } from "@/hooks/useAlerts";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { sortedReverseChronological } from "@/lib/alerts";
import {
  alertText,
  clearAlerts,
  getWebNotificationPermission,
  markAllRead,
  requestWebNotificationPermission,
  type WebNotificationPermission,
} from "@/store/notificationStore";
import type { NotificationDrawerSlotProps } from "./NotificationBell";

/**
 * Notification drawer: newest alerts first, marks everything read when it
 * opens, offers a clear button and the Web Notification permission request.
 * Requirements: 6.5, 6.9, 6.10, 6.11, 6.12, 6.13, 6.16
 */
export function NotificationDrawer({ open, onClose }: NotificationDrawerSlotProps) {
  const { alerts, unread } = useAlerts();
  const { lang, t } = useLanguage();
  const { formatTime } = useFormatTime();
  const [permission, setPermission] = useState<WebNotificationPermission>("unsupported");

  // Opening the drawer marks all alerts read (also covers alerts arriving while open).
  useEffect(() => {
    if (open && unread > 0) markAllRead();
  }, [open, unread]);

  if (!open) return null;

  // The drawer only renders after user interaction (client-side), so the live
  // permission can be read during render; the state holds the latest request result.
  const livePermission = getWebNotificationPermission();
  const effectivePermission = permission === "unsupported" ? livePermission : permission;

  const sorted = sortedReverseChronological(alerts);

  const onRequestPermission = () => {
    void requestWebNotificationPermission().then(setPermission);
  };

  return (
    <div
      role="dialog"
      aria-label={t("notif.drawer.title")}
      className="absolute right-0 top-full z-(--z-drawer) mt-2 flex max-h-[80vh] w-[min(24rem,calc(100vw-2rem))] flex-col rounded-lg border border-border bg-surface p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{t("notif.drawer.title")}</h2>
        <button
          type="button"
          onClick={onClose}
          className="min-h-12 min-w-12 rounded-lg border border-border px-3 font-semibold"
        >
          {t("common.close")}
        </button>
      </div>

      <div className="mt-3">
        {effectivePermission === "default" && (
          <button
            type="button"
            onClick={onRequestPermission}
            className="min-h-12 w-full rounded-lg border border-foreground px-3 font-semibold text-foreground hover:bg-surface-2"
          >
            {t("notif.permission.request")}
          </button>
        )}
        {effectivePermission === "denied" && (
          <p className="text-muted">{t("notif.permission.denied")}</p>
        )}
        {effectivePermission === "unsupported" && (
          <p className="text-muted">{t("notif.permission.unsupported")}</p>
        )}
      </div>

      {sorted.length === 0 ? (
        <p className="mt-3 text-muted">{t("notif.drawer.empty")}</p>
      ) : (
        <>
          <ul className="mt-3 flex-1 space-y-2 overflow-y-auto" data-testid="alert-list">
            {sorted.map((alert) => {
              const { title, body } = alertText(alert, lang, undefined, formatTime);
              return (
                <li
                  key={alert.id}
                  className="rounded-lg border border-border p-3"
                  data-testid="alert-item"
                >
                  <p className="text-lg font-bold">{title}</p>
                  <p className="text-base tabular-nums">{body}</p>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            onClick={clearAlerts}
            className="mt-3 min-h-12 w-full rounded-lg border border-foreground px-3 font-semibold text-foreground"
          >
            {t("notif.clear")}
          </button>
        </>
      )}
    </div>
  );
}
