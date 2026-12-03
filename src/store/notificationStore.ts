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
import { alertTypeEnabled } from "@/lib/alert-prefs";
import { getAlertPrefs } from "./alertPrefsStore";
import {
  appendAlerts,
  unreadCount,
  deriveAlertEvents,
  type AlertEvent,
  type AlertType,
  type StateTransition,
} from "@/lib/alerts";
import { formatTime } from "@/lib/format-time";
import { WALL_CLOCK_OFFSET_MS } from "@/lib/schedule-engine";
import { migrateLegacyFeederId } from "@/lib/migrate";
import { SEED_SUBSTATIONS, getSubstation } from "@/lib/seed";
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

/** Feeders of every seeded substation (alerts of other substations stay stored). */
const ALL_FEEDERS = SEED_SUBSTATIONS.flatMap((s) => s.feeders);

const EMPTY: readonly AlertEvent[] = Object.freeze([]) as readonly AlertEvent[];

/** Keeps only well-formed alerts for known feeders; capped to the newest 100. */
export function sanitizeAlerts(raw: unknown): AlertEvent[] {
  try {
    let entries: unknown = raw;
    if (entries !== null && typeof entries === "object" && !Array.isArray(entries)) {
      entries = (entries as { alerts?: unknown }).alerts;
    }
    if (!Array.isArray(entries)) return [];
    const known = new Set<string>(ALL_FEEDERS.map((f) => f.id));
    const seenIds = new Set<string>();
    const valid: AlertEvent[] = [];
    for (let i = 0; i < entries.length; i++) {
      const e: unknown = entries[i];
      if (e === null || typeof e !== "object") continue;
      const o = e as Record<string, unknown>;
      const feederId =
        typeof o.feederId === "string" ? migrateLegacyFeederId(o.feederId) : undefined;
      if (
        typeof o.id !== "string" ||
        feederId === undefined ||
        !known.has(feederId) ||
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
        feederId,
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

function feederIdsOf(substationId: string): Set<string> {
  return new Set<string>((getSubstation(substationId)?.feeders ?? []).map((f) => f.id));
}

/** Alerts whose feeder belongs to the given substation (order preserved). */
export function alertsForSubstation(
  alerts: readonly AlertEvent[],
  substationId: string,
): AlertEvent[] {
  const ids = feederIdsOf(substationId);
  return alerts.filter((a) => ids.has(a.feederId));
}

/** Unread alerts for the given substation's feeders only. */
export function unreadCountForSubstation(
  alerts: readonly AlertEvent[],
  substationId: string,
): number {
  return unreadCount(alertsForSubstation(alerts, substationId));
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

export function feederDisplayName(feederId: FeederId, lang: Language): string {
  const feeder = ALL_FEEDERS.find((f) => f.id === feederId);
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
  const prefs = getAlertPrefs();
  const wanted = transitions.filter((tr) => alertTypeEnabled(prefs, tr.kind));
  const incoming = deriveAlertEvents(wanted, getSubscriptions());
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

/**
 * Marks the given substation's alerts read. Other substations' alerts are
 * untouched. No-op (same snapshot) when none of them is unread.
 */
export function markAllRead(substationId: string): void {
  const current = store.getSnapshot();
  const ids = feederIdsOf(substationId);
  if (current.every((a) => a.read || !ids.has(a.feederId))) return;
  store.set(current.map((a) => (ids.has(a.feederId) && !a.read ? { ...a, read: true } : a)));
}

/** Removes the given substation's alerts; other substations' alerts stay stored. */
export function clearAlerts(substationId: string): void {
  const current = store.getSnapshot();
  const ids = feederIdsOf(substationId);
  if (!current.some((a) => ids.has(a.feederId))) return;
  const kept = current.filter((a) => !ids.has(a.feederId));
  store.set(kept.length === 0 ? EMPTY : kept);
}

