/**
 * Notification center store, persisted under `agrogrid.notifications.v1`.
 *
 * Consumes substation StateTransition events through `ingestTransitions`
 * (the layout wires the substation store to it), derives AlertEvents for
 * subscribed feeders, appends them (cap 100) and notifies toast listeners.
 * Web Notification creation is best effort and never throws.
 *
 * Requirements: 6.1, 6.2, 6.3, 6.4, 6.11, 6.12, 6.13, 6.14, 6.15
 */
import {
  appendAlerts,
  deriveAlertEvents,
  markAllRead as markAllReadPure,
  type AlertEvent,
  type AlertType,
  type StateTransition,
} from "@/lib/alerts";
import { formatTime } from "@/lib/format-time";
import { WALL_CLOCK_OFFSET_MS } from "@/lib/schedule-engine";
import { SEED_FEEDERS } from "@/lib/seed";
import { t, type Language } from "@/lib/translate";
import type { FeederId } from "@/lib/types";
import { createPersistedStore } from "./persistedStore";
import { getLanguage } from "./languageStore";
import { getPreferences } from "./preferencesStore";
import { getSubscriptions } from "./subscriptionStore";

export const NOTIFICATIONS_STORAGE_KEY = "agrogrid.notifications.v1";

const ALERT_TYPES: readonly AlertType[] = [
  "ACTIVE",
  "COMPENSATION",
  "FAULT",
  "SCHEDULE_CHANGE",
];

const EMPTY: readonly AlertEvent[] = Object.freeze([]) as readonly AlertEvent[];

/** Keeps only well-formed alerts for known feeders; capped to the newest 100. */
export function sanitizeAlerts(raw: unknown): AlertEvent[] {
  try {
    let entries: unknown = raw;
    if (entries !== null && typeof entries === "object" && !Array.isArray(entries)) {
      entries = (entries as { alerts?: unknown }).alerts;
    }
    if (!Array.isArray(entries)) return [];
    const known = new Set<string>(SEED_FEEDERS.map((f) => f.id));
    const seenIds = new Set<string>();
    const valid: AlertEvent[] = [];
    for (let i = 0; i < entries.length; i++) {
      const e: unknown = entries[i];
      if (e === null || typeof e !== "object") continue;
      const o = e as Record<string, unknown>;
      if (
        typeof o.id !== "string" ||
        typeof o.feederId !== "string" ||
        !known.has(o.feederId) ||
        typeof o.type !== "string" ||
        !(ALERT_TYPES as readonly string[]).includes(o.type) ||
        typeof o.atMs !== "number" ||
        !Number.isFinite(o.atMs) ||
        typeof o.read !== "boolean" ||
        seenIds.has(o.id)
      ) {
        continue;
      }
      seenIds.add(o.id);
      valid.push({
        id: o.id,
        feederId: o.feederId,
        type: o.type as AlertType,
        atMs: o.atMs,
        read: o.read,
      });
    }
    return appendAlerts([], valid);
  } catch {
    return [];
  }
}

function parseAlerts(raw: string | null): readonly AlertEvent[] {
  if (raw === null) return EMPTY;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return EMPTY;
  }
  const alerts = sanitizeAlerts(parsed);
  return alerts.length === 0 ? EMPTY : alerts;
}

const store = createPersistedStore<readonly AlertEvent[]>({
  key: NOTIFICATIONS_STORAGE_KEY,
  initial: EMPTY,
  parse: parseAlerts,
  serialize: (alerts) => JSON.stringify({ alerts }),
});

export const subscribeNotifications = store.subscribe;
/** Alerts in chronological order (oldest first); stable between changes. */
export const getAlerts = store.getSnapshot;
export const getServerAlerts = store.getServerSnapshot;
export const reloadNotificationStore = store.__reload;

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

export function feederDisplayName(feederId: FeederId, lang: Language): string {
  const feeder = SEED_FEEDERS.find((f) => f.id === feederId);
  return feeder ? feeder.name[lang] : feederId;
}

/**
 * Title and body for an alert in the given language. The timestamp follows the
 * stored time-format preference unless `formatAlertTime` is supplied (React
 * callers pass the `useFormatTime` formatter so they re-render on change).
 */
export function alertText(
  alert: AlertEvent,
  lang: Language,
  resolveName: (feederId: FeederId, lang: Language) => string = feederDisplayName,
  formatAlertTime: (instantMs: number) => string = (instantMs) =>
    formatTime(instantMs, getPreferences().timeFormat, lang, WALL_CLOCK_OFFSET_MS / 60_000),
): { title: string; body: string } {
  const params = {
    feeder: resolveName(alert.feederId, lang),
    time: formatAlertTime(alert.atMs),
  };
  return {
    title: t(`alert.${alert.type}.title` as const, lang, params),
    body: t(`alert.${alert.type}.body` as const, lang, params),
  };
}

// ---------------------------------------------------------------------------
// Web Notification (best effort)
// ---------------------------------------------------------------------------

export type WebNotificationPermission = "granted" | "denied" | "default" | "unsupported";

export function getWebNotificationPermission(): WebNotificationPermission {
  try {
    if (typeof window === "undefined" || typeof Notification === "undefined") {
      return "unsupported";
    }
    const p = Notification.permission;
    return p === "granted" || p === "denied" || p === "default" ? p : "unsupported";
  } catch {
    return "unsupported";
  }
}

/** Asks for permission. Never throws; resolves to the resulting state. */
export async function requestWebNotificationPermission(): Promise<WebNotificationPermission> {
  try {
    if (getWebNotificationPermission() === "unsupported") return "unsupported";
    await Notification.requestPermission();
  } catch {
    // ignore: fall through to report the current state
  }
  return getWebNotificationPermission();
}

/**
 * Shows a Web Notification only when supported and granted. Returns whether
 * one was created. Never throws, so toast and drawer are never blocked.
 */
export function showWebNotification(title: string, body: string, tag?: string): boolean {
  try {
    if (getWebNotificationPermission() !== "granted") return false;
    new Notification(title, tag === undefined ? { body } : { body, tag });
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Incoming-alert listeners (toast host)
// ---------------------------------------------------------------------------

type IncomingListener = (alerts: readonly AlertEvent[]) => void;
const incomingListeners = new Set<IncomingListener>();

/** Called with each batch of newly derived alerts, for toast display. */
export function subscribeIncomingAlerts(listener: IncomingListener): () => void {
  incomingListeners.add(listener);
  return () => {
    incomingListeners.delete(listener);
  };
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

/**
 * Entry point for substation transitions. Alerts are created only for
 * subscribed feeders. The log is updated first, then toast listeners and the
 * Web Notification run; failures in either cannot affect the log.
 * Returns the newly created alerts.
 */
export function ingestTransitions(transitions: readonly StateTransition[]): AlertEvent[] {
  if (transitions.length === 0) return [];
  const incoming = deriveAlertEvents(transitions, getSubscriptions());
  if (incoming.length === 0) return [];

  store.set(appendAlerts(store.getSnapshot(), incoming));

  for (const listener of Array.from(incomingListeners)) {
    try {
      listener(incoming);
    } catch {
      // A faulty toast listener must not block the others.
    }
  }

  const lang = getLanguage();
  for (const alert of incoming) {
    const { title, body } = alertText(alert, lang);
    showWebNotification(title, body, alert.id);
  }
  return incoming;
}

/** Marks every alert read. No-op (same snapshot) when nothing is unread. */
export function markAllRead(): void {
  const current = store.getSnapshot();
  if (current.every((a) => a.read)) return;
  store.set(markAllReadPure(current));
}

/** Removes all alerts. */
export function clearAlerts(): void {
  if (store.getSnapshot().length === 0) return;
  store.set(EMPTY);
}
