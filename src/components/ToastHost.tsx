"use client";

import { useEffect, useRef, useState } from "react";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import type { AlertEvent } from "@/lib/alerts";
import {
  alertText,
  alertsForSubstation,
  subscribeIncomingAlerts,
} from "@/store/notificationStore";

const TOAST_DURATION_MS = 8000;
const MAX_TOASTS = 4;

/**
 * Shows a toast for each incoming alert synchronously on the store event
 * (well within 1 second). Text is rendered in the selected language.
 * Requirements: 6.5, 6.6, 6.16
 */
export function ToastHost() {
  const { lang, t } = useLanguage();
  const { formatTime } = useFormatTime();
  const substationId = useSelectedSubstationId();
  const substationRef = useRef(substationId);
  const [allToasts, setToasts] = useState<readonly AlertEvent[]>([]);
  // Toasts of other substations stay hidden (and expire by timer).
  const toasts = alertsForSubstation(allToasts, substationId);

  useEffect(() => {
    substationRef.current = substationId;
  }, [substationId]);

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const unsubscribe = subscribeIncomingAlerts((all) => {
      const incoming = alertsForSubstation(all, substationRef.current);
      if (incoming.length === 0) return;
      setToasts((prev) => [...prev, ...incoming].slice(-MAX_TOASTS));
      for (const alert of incoming) {
        const timer = setTimeout(() => {
          timers.delete(timer);
          setToasts((prev) => prev.filter((a) => a.id !== alert.id));
        }, TOAST_DURATION_MS);
        timers.add(timer);
      }
    });
    return () => {
      unsubscribe();
      timers.forEach(clearTimeout);
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      role="region"
      aria-label={t("toast.region")}
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-(--z-toast) flex max-h-[calc(100dvh-2rem)] flex-col items-center gap-2 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      {toasts.map((alert) => {
        const { title, body } = alertText(alert, lang, undefined, formatTime);
        return (
          <div
            key={alert.id}
            role="status"
            data-testid="toast"
            className="pointer-events-auto flex w-full max-w-[calc(100vw-2rem)] items-start break-words md:max-w-md gap-3 rounded-lg border border-foreground bg-surface p-4"
          >
            <div className="min-w-0 flex-1">
              <p className="text-lg font-bold">{title}</p>
              <p className="text-base tabular-nums">{body}</p>
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((a) => a.id !== alert.id))}
              className="min-h-12 min-w-12 rounded-lg border border-border px-3 font-semibold"
            >
              {t("toast.dismiss")}
            </button>
          </div>
        );
      })}
    </div>
  );
}
