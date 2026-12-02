"use client";

import Link from "next/link";
import { useId, type ReactNode } from "react";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { getSubstation } from "@/lib/seed";
import { useAreaSelection } from "@/store/areaStore";
import { SegmentedControl, type SegmentedOption } from "@/components/SegmentedControl";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { useNow } from "@/hooks/useNow";
import type { Preferences } from "@/lib/preferences";
import { setPreference, usePreferences } from "@/store/preferencesStore";

function SettingGroup({
  legend,
  children,
}: {
  legend: string;
  children: (labelId: string) => ReactNode;
}) {
  const labelId = useId();
  return (
    <section className="rounded-lg border border-border bg-surface p-4 md:p-5">
      <h2 id={labelId} className="mb-4 text-base font-semibold text-foreground">
        {legend}
      </h2>
      {children(labelId)}
    </section>
  );
}

function MyAreaCard() {
  const { lang, t } = useLanguage();
  const area = useAreaSelection();
  const substationId = useSelectedSubstationId();
  const substation = getSubstation(substationId);
  const substationName = substation?.name[lang] ?? substationId;
  const villageRef = area?.villageRef ?? null;
  const village =
    villageRef !== null
      ? (substation?.villages.find((v) => v.id === villageRef)?.name[lang] ?? villageRef)
      : null;
  const pin = area?.pinCode ?? null;

  return (
    <section
      data-testid="my-area"
      className="rounded-lg border border-border bg-surface p-4 md:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">{t("settings.myArea")}</h2>
          <div className="mt-2 space-y-1 break-words text-[15px] text-foreground">
            {village !== null && <p data-testid="my-area-village">{village}</p>}
            {pin !== null && (
              <p className="tabular-nums text-muted">
                {t("setup.pin.label")}: {pin}
              </p>
            )}
            <p data-testid="my-area-substation" className="text-muted">
              {substationName}
            </p>
          </div>
        </div>
        <Link
          href="/setup?step=area"
          data-testid="my-area-change"
          className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-lg border border-border bg-surface-2 px-4 text-[15px] font-semibold text-foreground"
        >
          {t("overview.change")}
        </Link>
      </div>
    </section>
  );
}

export function SettingsScreen() {
  const { t } = useLanguage();
  const prefs = usePreferences();
  const { formatTime } = useFormatTime();
  const nowMs = useNow();

  const timeOptions: readonly SegmentedOption<Preferences["timeFormat"]>[] = [
    { value: "12h", label: t("settings.timeFormat.12h"), testId: "timeFormat-12h" },
    { value: "24h", label: t("settings.timeFormat.24h"), testId: "timeFormat-24h" },
  ];
  const languageOptions: readonly SegmentedOption<Preferences["language"]>[] = [
    { value: "en", label: t("settings.language.en"), testId: "language-en" },
    { value: "pa", label: t("settings.language.pa"), testId: "language-pa" },
  ];
  // Stored values are "night" / "day"; labels are Dark / Light.
  const themeOptions: readonly SegmentedOption<Preferences["theme"]>[] = [
    { value: "night", label: t("settings.theme.dark"), testId: "theme-night" },
    { value: "day", label: t("settings.theme.light"), testId: "theme-day" },
  ];

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <h1 className="text-xl font-semibold text-foreground">{t("settings.title")}</h1>

      <MyAreaCard />

      <SettingGroup legend={t("settings.timeFormat")}>
        {(labelId) => (
          <>
            <SegmentedControl
              labelledBy={labelId}
              options={timeOptions}
              value={prefs.timeFormat}
              onChange={(v) => setPreference("timeFormat", v)}
            />
            <p
              data-testid="time-preview"
              aria-live="polite"
              className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted"
            >
              <span>{t("settings.preview")}:</span>
              <span className="text-xl font-semibold tabular-nums text-foreground">
                {nowMs === null ? t("time.placeholder") : formatTime(nowMs)}
              </span>
            </p>
          </>
        )}
      </SettingGroup>

      <SettingGroup legend={t("settings.language")}>
        {(labelId) => (
          <SegmentedControl
            labelledBy={labelId}
            options={languageOptions}
            value={prefs.language}
            onChange={(v) => setPreference("language", v)}
          />
        )}
      </SettingGroup>

      <SettingGroup legend={t("settings.theme")}>
        {(labelId) => (
          <SegmentedControl
            labelledBy={labelId}
            options={themeOptions}
            value={prefs.theme}
            onChange={(v) => setPreference("theme", v)}
          />
        )}
      </SettingGroup>
    </div>
  );
}
