/**
 * Selected UI language: a thin selector over the preferences store.
 * Defaults to English. Requirements: 15.5, 15.6
 */
import { DEFAULT_LANGUAGE, LANGUAGES, type Language } from "@/lib/translate";
import {
  getPreferences,
  getServerPreferences,
  reloadPreferencesStore,
  setPreference,
  subscribePreferences,
} from "./preferencesStore";

function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
}

export const subscribeLanguage = subscribePreferences;

export function getLanguage(): Language {
  const lang: unknown = getPreferences().language;
  return isLanguage(lang) ? lang : DEFAULT_LANGUAGE;
}

export function getServerLanguage(): Language {
  const lang: unknown = getServerPreferences().language;
  return isLanguage(lang) ? lang : DEFAULT_LANGUAGE;
}

export const reloadLanguageStore = reloadPreferencesStore;

/** Ignores invalid values. */
export function setLanguage(lang: Language): void {
  if (!isLanguage(lang)) return;
  setPreference("language", lang);
}

export function toggleLanguage(): void {
  setLanguage(getLanguage() === "en" ? "pa" : "en");
}
