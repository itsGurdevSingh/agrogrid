"use client";

import { CallButton, CompactContactRow } from "@/components/ui/CallButton";
import { Collapsible } from "@/components/ui/Collapsible";
import { Pill } from "@/components/ui/Pill";
import { useLanguage } from "@/hooks/useLanguage";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { SUBSTATION_HELPLINE } from "@/lib/contacts";
import { getSubstation } from "@/lib/seed";

/**
 * Contacts & help, built to fit one phone screen: the helpline as one big call card, each feeder's
 * lineman on one compact row, and the outage advice folded away until needed.
 */
export function HelpScreen() {
  const { lang, t } = useLanguage();
  const substation = getSubstation(useSelectedSubstationId());
  const feeders = substation?.feeders ?? [];

  return (
    <div className="flex min-w-0 flex-col gap-3 px-5 pt-4 pb-4 md:gap-6 md:px-10 md:pt-9 md:pb-7">
      <header className="flex min-w-0 flex-col gap-1">
        <h1 className="t-title min-w-0 break-words text-ink">{t("help.title")}</h1>
        <p className="t-small text-muted">{substation?.name[lang] ?? ""}</p>
      </header>

      <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-3">
          {/* The one number to call first. */}
          <div className="flex min-w-0 items-center gap-3 rounded-xl bg-hero px-4 py-3 text-hero-ink">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="t-row break-words">{t("help.helpline")}</p>
              <p className="t-small break-words text-hero-muted">{t("help.helplineSub")}</p>
              <p className="t-body font-semibold tabular-nums">{SUBSTATION_HELPLINE}</p>
            </div>
            <CallButton name={t("help.helpline")} phone={SUBSTATION_HELPLINE} tone="ink" />
          </div>

          <section aria-labelledby="linemen" className="flex min-w-0 flex-col rounded-xl border border-line bg-panel px-4 py-2">
            <div className="flex items-center justify-between gap-2 pt-1">
              <h2 id="linemen" className="t-section text-ink">
                {t("help.linemen")}
              </h2>
              <Pill tone="muted">{t("help.sample")}</Pill>
            </div>
            <ul className="flex flex-col divide-y divide-line">
              {feeders.map((f) => (
                <li key={f.id}>
                  <CompactContactRow name={f.lineman.name} role={f.name[lang]} phone={f.lineman.phone} />
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <Collapsible title={t("help.outTitle")}>
            <ul className="flex list-disc flex-col gap-2 pl-5">
              <li className="t-small text-ink">{t("help.out1")}</li>
              <li className="t-small text-ink">{t("help.out2")}</li>
              <li className="t-small text-ink">{t("help.out3")}</li>
            </ul>
          </Collapsible>
          <Collapsible title={t("help.schedTitle")}>
            <p className="t-small text-ink">{t("help.schedBody")}</p>
          </Collapsible>
        </div>
      </div>
    </div>
  );
}
