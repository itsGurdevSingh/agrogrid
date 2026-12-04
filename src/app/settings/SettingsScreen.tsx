"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { ArrowRightIcon, BellIcon, CheckSmallIcon, PhoneIcon, PinIcon } from "@/components/icons/mono";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { getSubstation } from "@/lib/seed";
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

/** A setting with two or three choices, all visible: one tap changes it. */
function ChoiceField({
  label,
  choices,
  current,
  onChoose,
}: {
  label: string;
  choices: Choice[];
  current: string;
  onChoose: (value: string) => void;
}) {
  const id = useId();
  return (
    <div role="radiogroup" aria-labelledby={id} className="flex min-w-0 flex-col gap-1.5">
      <p id={id} className="t-control text-ink">
        {label}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {choices.map((c) => {
          const on = c.value === current;
          return (
            <button
              key={c.value}
              type="button"
              role="radio"
              aria-checked={on}
              lang={c.lang}
              onClick={() => onChoose(c.value)}
              className={`t-control flex min-h-12 items-center justify-center gap-2 rounded-[10px] border px-3 ${on ? "border-ink bg-ink text-on-ink" : "border-line bg-panel text-ink hover:border-ink"}`}
            >
              {on && <CheckSmallIcon size={14} />}
              {c.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Settings: display, saved area, alerts summary, contacts (mobile) and data reset. */
export function SettingsScreen() {
  const { t, lang } = useLanguage();
  const substation = getSubstation(useSelectedSubstationId());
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
                current={prefs.language}
                choices={[
                  { value: "en", label: "English", lang: "en" },
                  { value: "pa", label: "ਪੰਜਾਬੀ", lang: "pa" },
                ]}
                onChoose={(v) => setPreference("language", v === "pa" ? "pa" : "en")}
              />
              <ChoiceField
                label={t(fieldKeys.appearance)}
                current={prefs.theme}
                choices={[
                  { value: "day", label: t("set.light") },
                  { value: "night", label: t("set.dark") },
                ]}
                onChoose={(v) => setPreference("theme", v === "night" ? "night" : "day")}
              />
              <ChoiceField
                label={t(fieldKeys.timeFormat)}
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
              <Link href="/settings/area" className="flex min-h-16 min-w-0 items-center gap-3 rounded-xl border border-line bg-panel p-3.5 hover:border-ink">
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-soft text-ink">
                  <PinIcon size={18} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="t-row break-words text-ink">{substation?.name[lang] ?? place}</span>
                  <span className="t-small break-words text-muted">
                    {t("set.areaLine", { district: substation?.district[lang] ?? "", n: followed.length, total: substation?.feeders.length ?? 0 })}
                  </span>
                </span>
                <span className="t-control shrink-0 rounded-lg bg-soft px-3 py-2 text-ink">{t("area.change")}</span>
              </Link>
            </section>
          </>
        }
        supporting={
          <>
            <section aria-labelledby="notifs" className="flex flex-col gap-3 py-1">
              <SectionHeading id="notifs">{t("set.notifs")}</SectionHeading>
              <Link href="/alerts" className="flex min-h-16 min-w-0 items-center gap-3 rounded-xl border border-line bg-panel p-3.5 hover:border-ink">
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-soft text-ink">
                  <BellIcon size={18} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="t-row break-words text-ink">{t("set.powerAlerts")}</span>
                  <span className="t-small break-words text-muted">{t("set.alertsLine", { n: alertsOn })}</span>
                </span>
                <Pill>{t(alertsOn > 0 ? "common.on" : "common.off")}</Pill>
              </Link>
            </section>

            <Link href="/help" className="flex min-h-16 min-w-0 items-center gap-3 rounded-xl border border-line bg-panel p-3.5 hover:border-ink">
              <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-soft text-ink">
                <PhoneIcon size={18} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="t-row break-words text-ink">{t("help.title")}</span>
                <span className="t-small break-words text-muted">{t("help.fromSettingsSub")}</span>
              </span>
              <span aria-hidden="true" className="shrink-0 text-muted">
                <ArrowRightIcon />
              </span>
            </Link>

            <section aria-labelledby="device" className="flex flex-col gap-3 py-1">
              <SectionHeading id="device">{t("set.device")}</SectionHeading>
              <p className="t-small text-muted">{t("set.deviceBody")}</p>
              <button
                ref={clearRef}
                type="button"
                onClick={() => setClearOpen("confirm")}
                className="t-control flex min-h-11 w-full items-center justify-center rounded-[10px] border border-line bg-panel p-3 text-ink hover:border-ink"
              >
                {t("set.clear")}
              </button>
            </section>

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


