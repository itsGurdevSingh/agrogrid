/**
 * Farmer preferences (time format, language, theme), persisted under
 * `agrogrid.preferences.v1`. Writes are synchronous, so they land well within
 * one second. Other tabs are synced by the shared `storage` listener.
 * Requirements: 15.5, 15.6, 21.6, 21.7, 21.8, 21.9, 21.10, 21.11, 21.13
 */
import { useSyncExternalStore } from "react";
import {
  DEFAULT_PREFERENCES,
  parsePreferences,
  sanitizePreferences,
  serializePreferences,
  type Preferences,
} from "@/lib/preferences";
import { createPersistedStore } from "./persistedStore";

export const PREFERENCES_STORAGE_KEY = "agrogrid.preferences.v1";

/** Old language keys, read once as a migration source. */
const LEGACY_LANGUAGE_KEYS = ["agrogrid.language", "agrogrid.language.v1"] as const;

function readLegacyLanguage(): unknown {
  try {
    if (typeof window === "undefined") return undefined;
    for (const key of LEGACY_LANGUAGE_KEYS) {
      const raw = window.localStorage.getItem(key);
      if (raw === null) continue;
      try {
        return JSON.parse(raw) as unknown;
      } catch {
        return raw;
      }
    }
  } catch {
    // storage unavailable
  }
  return undefined;
}

function parseStored(raw: string | null): Preferences {
  if (raw === null) {
    const legacy = readLegacyLanguage();
    return legacy === undefined
      ? { ...DEFAULT_PREFERENCES }
      : sanitizePreferences({ language: legacy });
  }
  return parsePreferences(raw);
}

const store = createPersistedStore<Preferences>({
  key: PREFERENCES_STORAGE_KEY,
  initial: DEFAULT_PREFERENCES,
  parse: parseStored,
  serialize: serializePreferences,
});

export const subscribePreferences = store.subscribe;
export const getPreferences = store.getSnapshot;
export const getServerPreferences = store.getServerSnapshot;
export const reloadPreferencesStore = store.__reload;

/** Sets one preference. Invalid values fall back per field to the current value. */
export function setPreference<K extends keyof Preferences>(
  key: K,
  value: Preferences[K],
): void {
  const current = store.getSnapshot();
  const next = sanitizePreferences({ ...current, [key]: value });
  if (next[key] !== current[key]) store.set(next);
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribePreferences, getPreferences, getServerPreferences);
}
