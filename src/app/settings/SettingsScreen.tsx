"use client";

import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { CalendarIcon, SettingsIcon } from "@/components/icons";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import type { Preferences } from "@/lib/preferences";
import type { TranslationKey } from "@/lib/translate";
import { setPreference, usePreferences } from "@/store/preferencesStore";

interface Option<V extends string> {
  value: V;
  labelKey: TranslationKey;
}

interface SegmentedProps<K extends keyof Preferences> {
  prefKey: K;
  legend: string;
  value: Preferences[K];
  options: readonly Option<Preferences[K]>[];
  t: (key: TranslationKey) => string;
}

/** Segmented radio group: roving tabindex, arrow keys move and select. */
function Segmented<K extends keyof Preferences>({
  prefKey,
  legend,
  value,
  options,
  t,
}: SegmentedProps<K>) {
  const labelId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function select(index: number) {
    const opt = options[index];
    setPreference(prefKey, opt.value);
    refs.current[index]?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = options.length - 1;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = index === last ? 0 : index + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = index === 0 ? last : index - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    if (next !== null) {
      e.preventDefault();
      select(next);
    }
  }

  return (
    <div>
      <h2 id={labelId} className="mb-3 text-xl font-bold">
        {legend}
      </h2>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="grid grid-cols-1 gap-2 sm:grid-cols-2"
      >
        {options.map((opt, i) => {
          const checked = opt.value === value;
          return (
            <button
              key={opt.value}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              data-testid={`${prefKey}-${opt.value}`}
              onClick={() => select(i)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`min-h-14 min-w-12 rounded-xl border-2 px-4 py-3 text-lg font-bold transition-colors ${
                checked
                  ? "border-accent bg-accent text-on-accent"
                  : "border-border bg-surface text-foreground hover:border-accent"
              }`}
            >
              {t(opt.labelKey)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <section className="rounded-2xl border-2 border-border bg-surface p-5">{children}</section>;
}

const TIME_OPTIONS = [
  { value: "12h", labelKey: "settings.timeFormat.12h" },
  { value: "24h", labelKey: "settings.timeFormat.24h" },
] as const satisfies readonly Option<Preferences["timeFormat"]>[];

const LANGUAGE_OPTIONS = [
  { value: "en", labelKey: "settings.language.en" },
  { value: "pa", labelKey: "settings.language.pa" },
] as const satisfies readonly Option<Preferences["language"]>[];

const THEME_OPTIONS = [
  { value: "night", labelKey: "settings.theme.night" },
  { value: "day", labelKey: "settings.theme.day" },
] as const satisfies readonly Option<Preferences["theme"]>[];

export function SettingsScreen() {
  const { t } = useLanguage();
  const prefs = usePreferences();
  const { formatTime } = useFormatTime();
  const nowMs = useNow();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 p-4">
      <h1 className="flex items-center gap-3 text-3xl font-extrabold">
        <SettingsIcon size={32} />
        {t("settings.title")}
      </h1>

      <Card>
        <Segmented
          prefKey="timeFormat"
          legend={t("settings.timeFormat")}
          value={prefs.timeFormat}
          options={TIME_OPTIONS}
          t={t}
        />
        <p
          data-testid="time-preview"
          aria-live="polite"
          className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border-2 border-border px-4 py-3 text-lg"
        >
          <CalendarIcon size={24} />
          <span className="text-muted">{t("settings.preview")}:</span>
          <span className="text-2xl font-extrabold tabular-nums">
            {nowMs === null ? t("time.placeholder") : formatTime(nowMs)}
          </span>
        </p>
      </Card>

      <Card>
        <Segmented
          prefKey="language"
          legend={t("settings.language")}
          value={prefs.language}
          options={LANGUAGE_OPTIONS}
          t={t}
        />
      </Card>

      <Card>
        <Segmented
          prefKey="theme"
          legend={t("settings.theme")}
          value={prefs.theme}
          options={THEME_OPTIONS}
          t={t}
        />
      </Card>
    </main>
  );
}
