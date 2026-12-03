/**
 * Alert type preferences (power, fault, make-up, schedule), persisted under
 * `agrogrid.alert-prefs.v1`. Everything is on by default.
 */
import { useSyncExternalStore } from "react";
import {
  DEFAULT_ALERT_PREFS,
  parseAlertPrefs,
  serializeAlertPrefs,
  type AlertPrefKey,
  type AlertTypePrefs,
} from "@/lib/alert-prefs";
import { createPersistedStore } from "./persistedStore";

export const ALERT_PREFS_STORAGE_KEY = "agrogrid.alert-prefs.v1";

const store = createPersistedStore<AlertTypePrefs>({
  key: ALERT_PREFS_STORAGE_KEY,
  initial: DEFAULT_ALERT_PREFS,
  parse: parseAlertPrefs,
  serialize: serializeAlertPrefs,
});

export const subscribeAlertPrefs = store.subscribe;
export const getAlertPrefs = store.getSnapshot;
export const getServerAlertPrefs = store.getServerSnapshot;
export const reloadAlertPrefsStore = store.__reload;

export function setAlertPref(key: AlertPrefKey, value: boolean): void {
  const current = store.getSnapshot();
  if (current[key] !== value) store.set({ ...current, [key]: value });
}

export function useAlertPrefs(): AlertTypePrefs {
  return useSyncExternalStore(subscribeAlertPrefs, getAlertPrefs, getServerAlertPrefs);
}
