/**
 * Selected UI language, persisted under `agrogrid.language.v1`.
 * Defaults to English. Requirements: 15.5, 15.6
 */
import { DEFAULT_LANGUAGE, LANGUAGES, type Language } from "@/lib/translate";
import { createPersistedStore } from "./persistedStore";

export const LANGUAGE_STORAGE_KEY = "agrogrid.language.v1";

function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && (LANGUAGES as readonly string[]).includes(value);
}

function parseLanguage(raw: string | null): Language {
  if (raw === null) return DEFAULT_LANGUAGE;
  let value: unknown = raw;
  try {
    value = JSON.parse(raw);
  } catch {
    // fall through with the raw string
  }
  return isLanguage(value) ? value : DEFAULT_LANGUAGE;
}

const store = createPersistedStore<Language>({
  key: LANGUAGE_STORAGE_KEY,
  initial: DEFAULT_LANGUAGE,
  parse: parseLanguage,
  serialize: (lang) => JSON.stringify(lang),
});

export const subscribeLanguage = store.subscribe;
export const getLanguage = store.getSnapshot;
export const getServerLanguage = store.getServerSnapshot;
export const reloadLanguageStore = store.__reload;

/** Ignores invalid values. */
export function setLanguage(lang: Language): void {
  if (!isLanguage(lang)) return;
  if (store.getSnapshot() === lang) return;
  store.set(lang);
}

export function toggleLanguage(): void {
  setLanguage(store.getSnapshot() === "en" ? "pa" : "en");
}
