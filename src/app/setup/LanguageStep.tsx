"use client";

import { useLanguage } from "@/hooks/useLanguage";
import type { Language, TranslationKey } from "@/lib/translate";
import type { SetupStepProps } from "./types";

/** Each choice is written in its own script, whatever language is active. */
const CHOICES: readonly { lang: Language; label: string; key: TranslationKey }[] = [
  { lang: "en", label: "English", key: "settings.language.en" },
  { lang: "pa", label: "ਪੰਜਾਬੀ", key: "settings.language.pa" },
];

/** Setup step 1: pick the language. Applies immediately (Requirements 42.1-42.5). */
export function LanguageStep({ state, update, next, headingRef }: SetupStepProps) {
  const { lang, setLang, t } = useLanguage();
  // The stored language is the source of truth; state.language mirrors it.
  const selected = lang;

  const choose = (value: Language) => {
    setLang(value);
    update({ language: value });
  };

  return (
    <section className="min-w-0 space-y-6">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="break-words text-xl font-semibold text-foreground outline-none md:text-2xl"
      >
        {t("setup.title.language")}
      </h1>

      <div
        role="radiogroup"
        aria-label={t("setup.title.language")}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        data-selected={state.language}
      >
        {CHOICES.map((c) => {
          const active = selected === c.lang;
          return (
            <button
              key={c.lang}
              type="button"
              role="radio"
              aria-checked={active}
              lang={c.lang}
              onClick={() => choose(c.lang)}
              className={`flex min-h-12 min-w-0 items-center justify-between gap-3 break-words rounded-lg border px-4 py-3 text-left text-xl font-semibold text-foreground ${
                active
                  ? "border-foreground bg-surface-2"
                  : "border-border bg-surface hover:bg-surface-2"
              }`}
            >
              <span className="min-w-0 break-words">{c.label}</span>
              <span
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 rounded-full border ${
                  active ? "border-foreground bg-foreground" : "border-border"
                }`}
              />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={next}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-[var(--primary)] px-6 text-[15px] font-semibold text-[var(--on-primary)] sm:w-auto"
      >
        {t("setup.next")}
      </button>
    </section>
  );
}

export default LanguageStep;
