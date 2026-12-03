"use client";

import { Fragment } from "react";
import { Divider, SectionHeading } from "@/components/ui/Layout";
import { SwitchGraphic } from "@/components/ui/Switch";
import { useLanguage } from "@/hooks/useLanguage";
import { ALERT_PREF_KEYS, type AlertPrefKey } from "@/lib/alert-prefs";
import type { TranslationKey } from "@/lib/translate";
import { setAlertPref, useAlertPrefs } from "@/store/alertPrefsStore";

const LABELS: Record<AlertPrefKey, { name: TranslationKey; sub: TranslationKey }> = {
  power: { name: "alerts.pref.power", sub: "alerts.pref.powerSub" },
  fault: { name: "alerts.pref.fault", sub: "alerts.pref.faultSub" },
  makeUp: { name: "alerts.pref.makeUp", sub: "alerts.pref.makeUpSub" },
  schedule: { name: "alerts.pref.schedule", sub: "alerts.pref.scheduleSub" },
};

/** One switch per kind of alert. Everything is on by default. */
export function AlertTypeSwitches() {
  const { t } = useLanguage();
  const prefs = useAlertPrefs();
  return (
    <section aria-labelledby="alert-types" className="flex flex-col gap-3 py-1">
      <SectionHeading id="alert-types">{t("alerts.typesTitle")}</SectionHeading>
      <p className="t-small text-muted">{t("alerts.typesHint")}</p>
      {ALERT_PREF_KEYS.map((key, i) => {
        const on = prefs[key];
        const label = LABELS[key];
        return (
          <Fragment key={key}>
            {i > 0 && <Divider />}
            <div className="flex min-h-[43px] items-center gap-2">
              <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
                <p className="t-row break-words text-ink">{t(label.name)}</p>
                <p className="t-small text-muted">{t(label.sub)}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={t("alerts.pref.switch", {
                  name: t(label.name),
                  state: t(on ? "common.on" : "common.off"),
                })}
                onClick={() => setAlertPref(key, !on)}
                className="flex min-h-11 shrink-0 items-center gap-[7px]"
              >
                <span className="t-label whitespace-nowrap text-ink">{t(on ? "common.on" : "common.off")}</span>
                <SwitchGraphic on={on} />
              </button>
            </div>
          </Fragment>
        );
      })}
    </section>
  );
}
