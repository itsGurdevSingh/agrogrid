"use client";

import { useLanguage } from "@/hooks/useLanguage";

/** English / Punjabi switch. Shows the name of the language it switches to. */
export function LanguageToggle() {
  const { lang, toggle, t } = useLanguage();
  const target = lang === "en" ? "pa" : "en";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t(lang === "en" ? "lang.switchTo" : "lang.switchToEn")}
      lang={target}
      className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-lg border border-foreground px-4 text-lg font-bold text-foreground hover:bg-surface-2"
    >
      {t(target === "pa" ? "lang.pa" : "lang.en")}
    </button>
  );
}
