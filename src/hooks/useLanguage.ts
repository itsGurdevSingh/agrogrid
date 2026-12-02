"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  getLanguage,
  getServerLanguage,
  setLanguage,
  subscribeLanguage,
  toggleLanguage,
} from "@/store/languageStore";
import {
  t as translate,
  type Language,
  type TranslationKey,
  type TranslationParams,
} from "@/lib/translate";

export interface UseLanguage {
  lang: Language;
  setLang: (lang: Language) => void;
  toggle: () => void;
  /** Translates a key into the selected language. */
  t: (key: TranslationKey, params?: TranslationParams) => string;
}

/**
 * Selected language, as reactive state. Changing it re-renders every
 * consumer without a page reload (Requirement 15.2).
 */
export function useLanguage(): UseLanguage {
  const lang = useSyncExternalStore(subscribeLanguage, getLanguage, getServerLanguage);
  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) => translate(key, lang, params),
    [lang],
  );
  return { lang, setLang: setLanguage, toggle: toggleLanguage, t };
}
