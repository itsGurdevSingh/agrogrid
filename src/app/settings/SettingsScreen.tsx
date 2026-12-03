"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { PageHeading, PageRegions, Screen, SectionHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { Sheet } from "@/components/ui/Sheet";
import { useAreaLabel } from "@/hooks/useAreaLabel";
import { useFeederViews } from "@/hooks/useFeederViews";
import { useLanguage } from "@/hooks/useLanguage";
import type { TranslationKey } from "@/lib/translate";
import { clearLocalData } from "@/services/clear-data";
import { usePreferences, setPreference } from "@/store/preferencesStore";
import { subscribeSubscriptions, getSubscriptions, getServerSubscriptions } from "@/store/subscriptionStore";
import { useSyncExternalStore } from "react";

type FieldId = "language" | "appearance" | "timeFormat";

interface Choice {
  value: string;
  label: string;
  lang?: string;
}

/** A labeled field that shows the current value and opens a choice sheet. */
function ChoiceField({
  label,
  value,
  choices,
  current,
  onChoose,
  title,
}: {
  label: string;
  value: string;
  choices: Choice[];
  current: string;
  onChoose: (value: string) => void;
  title: string;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <div className="flex flex-col gap-1.5">
      <p className="t-control text-ink">{label}</p>
      <button
        ref={ref}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="t-small flex min-h-11 w-full items-center justify-between gap-3 rounded-[10px] bg-soft px-3 py-[11px] text-left text-muted"
      >
        <span className="min-w-0 break-words">{value}</span>
        <span aria-hidden="true">▾</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title} returnFocusRef={ref}>
        <ul className="flex flex-col gap-2">
          {choices.map((c) => (
            <li key={c.value}>
              <button
                type="button"
                lang={c.lang}
                aria-pressed={c.value === current}
                onClick={() => {
                  onChoose(c.value);
                  setOpen(false);
                }}
                className={`t-control flex min-h-11 w-full items-center justify-between gap-3 rounded-[10px] border bg-panel px-3 py-2.5 text-left text-ink ${
                  c.value === current ? "border-ink" : "border-line"
                }`}
              >
                <span>{c.label}</span>
                <span aria-hidden="true">{c.value === current ? "✓" : ""}</span>
                {c.value === current && <span className="sr-only">{t("set.selected")}</span>}
              </button>
            </li>
          ))}
        </ul>
        <Button variant="panel" className="w-full" onClick={() => setOpen(false)}>
          {t("common.cancel")}
        </Button>
      </Sheet>
    </div>
  );
}

/** Settings: display, saved area, alerts summary, contacts (mobile) and data reset. */
export function SettingsScreen() {
  const { t } = useLanguage();
  const prefs = usePreferences();
  const place = useAreaLabel();
  const { followed } = useFeederViews();
  const subscribed = useSyncExternalStore(subscribeSubscriptions, getSubscriptions, getServerSubscriptions);
  const [clearOpen, setClearOpen] = useState<"confirm" | "done" | null>(null);
  const clearRef = useRef<HTMLButtonElement>(null);

  const alertsOn = followed.filter((v) => subscribed.has(v.feeder.id)).length;
  const fieldKeys: Record<FieldId, TranslationKey> = {
    language: "set.language",
    appearance: "set.appearance",
    timeFormat: "set.timeFormat",
  };

  const runClear = async () => {
    await clearLocalData();
    setClearOpen("done");
    window.setTimeout(() => {
      // A full reload restarts the in-memory stores empty, so router.push is not enough.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/setup";
    }, 1200);
  };

  return (
    <Screen>
      <PageHeading title={t("set.title")} subtitle={t("set.subtitle")} />
      <PageRegions
        primary={
          <>
            <section aria-labelledby="display" className="flex flex-col gap-3 py-1">
              <SectionHeading id="display">{t("set.display")}</SectionHeading>
              <ChoiceField
                label={t(fieldKeys.language)}
                title={t(fieldKeys.language)}
                value={prefs.language === "en" ? "English" : "ਪੰਜਾਬੀ"}
                current={prefs.language}
                choices={[
                  { value: "en", label: "English", lang: "en" },
                  { value: "pa", label: "ਪੰਜਾਬੀ", lang: "pa" },
                ]}
                onChoose={(v) => setPreference("language", v === "pa" ? "pa" : "en")}
              />
              <ChoiceField
                label={t(fieldKeys.appearance)}
                title={t(fieldKeys.appearance)}
                value={t(prefs.theme === "day" ? "set.light" : "set.dark")}
                current={prefs.theme}
                choices={[
                  { value: "day", label: t("set.light") },
                  { value: "night", label: t("set.dark") },
                ]}
                onChoose={(v) => setPreference("theme", v === "night" ? "night" : "day")}
              />
              <ChoiceField
                label={t(fieldKeys.timeFormat)}
                title={t(fieldKeys.timeFormat)}
                value={t(prefs.timeFormat === "24h" ? "set.h24" : "set.h12")}
                current={prefs.timeFormat}
                choices={[
                  { value: "24h", label: t("set.h24") },
                  { value: "12h", label: t("set.h12") },
                ]}
                onChoose={(v) => setPreference("timeFormat", v === "24h" ? "24h" : "12h")}
              />
            </section>

            <section aria-labelledby="area" className="flex flex-col gap-3 py-1">
              <SectionHeading id="area">{t("set.areaTitle")}</SectionHeading>
              <div className="flex min-h-[43px] flex-col gap-[3px]">
                <p className="t-row text-ink">{t("set.savedArea")}</p>
                <p className="t-small text-muted">{place}</p>
              </div>
              <Link
                href="/setup?step=area"
                className="t-control flex min-h-11 w-full items-center justify-center rounded-[10px] bg-soft p-3 text-ink"
              >
                {t("set.changeArea")}
              </Link>
            </section>
          </>
        }
        supporting={
          <>
            <section aria-labelledby="notifs" className="flex flex-col gap-3 py-1">
              <SectionHeading id="notifs">{t("set.notifs")}</SectionHeading>
              <div className="flex min-h-[43px] items-center gap-2">
                <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
                  <p className="t-row text-ink">{t("set.powerAlerts")}</p>
                  <p className="t-small text-muted">{t("set.alertsOn", { n: alertsOn })}</p>
                </div>
                <Pill>{t(alertsOn > 0 ? "common.on" : "common.off")}</Pill>
              </div>
              <Link href="/alerts" className="t-control text-ink">
                {t("set.manageAlerts")}
              </Link>
            </section>

            <section aria-labelledby="device" className="flex flex-col gap-3 py-1">
              <SectionHeading id="device">{t("set.device")}</SectionHeading>
              <p className="t-small text-muted">{t("set.deviceBody")}</p>
              <button
                ref={clearRef}
                type="button"
                onClick={() => setClearOpen("confirm")}
                className="t-control flex min-h-11 w-full items-center justify-center rounded-[10px] bg-soft p-3 text-ink"
              >
                {t("set.clear")}
              </button>
            </section>

            <Link href="/help" className="flex flex-col gap-1 py-1 md:hidden">
              <span className="t-row text-ink">{t("help.fromSettings")}</span>
              <span className="t-small text-muted">{t("help.fromSettingsSub")}</span>
            </Link>
          </>
        }
      />

      <Sheet
        open={clearOpen === "confirm"}
        onClose={() => setClearOpen(null)}
        title={t("set.clearTitle")}
        returnFocusRef={clearRef}
      >
        <p className="t-small text-muted">{t("set.clearBody")}</p>
        <Button variant="panel" className="w-full !bg-ink !text-on-ink" onClick={runClear}>
          {t("set.clearConfirm")}
        </Button>
        <Button variant="panel" className="w-full" onClick={() => setClearOpen(null)}>
          {t("common.cancel")}
        </Button>
      </Sheet>
      <Sheet open={clearOpen === "done"} onClose={() => setClearOpen(null)} title={t("set.cleared")}>
        <p role="status" className="t-small text-muted">
          {t("set.clearedBody")}
        </p>
      </Sheet>
    </Screen>
  );
}


