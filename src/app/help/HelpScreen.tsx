"use client";

import { Fragment } from "react";
import { ContactRow } from "@/components/ui/CallButton";
import { Divider, PageHeading, PageRegions, Screen, SectionHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { useLanguage } from "@/hooks/useLanguage";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { SUBSTATION_HELPLINE } from "@/lib/contacts";
import { getSubstation } from "@/lib/seed";

/** Contacts & help: helpline, each feeder's lineman, and outage guidance. */
export function HelpScreen() {
  const { lang, t } = useLanguage();
  const substation = getSubstation(useSelectedSubstationId());
  const feeders = substation?.feeders ?? [];

  return (
    <Screen>
      <PageHeading title={t("help.title")} subtitle={t("help.subtitle")} />
      <PageRegions
        primary={
          <section aria-labelledby="contacts" className="flex flex-col gap-3 py-1">
            <SectionHeading id="contacts">{substation?.name[lang] ?? ""}</SectionHeading>
            <div>
              <Pill tone="muted">{t("help.sample")}</Pill>
            </div>
            <ContactRow name={t("help.helpline")} role={t("help.helplineSub")} phone={SUBSTATION_HELPLINE} />
            {feeders.map((f) => (
              <Fragment key={f.id}>
                <Divider />
                <ContactRow
                  name={f.lineman.name}
                  role={t("help.linemanRole", { feeder: f.name[lang] })}
                  phone={f.lineman.phone}
                />
              </Fragment>
            ))}
          </section>
        }
        supporting={
          <>
            <section aria-labelledby="out" className="flex flex-col gap-3 py-1">
              <SectionHeading id="out">{t("help.outTitle")}</SectionHeading>
              <p className="t-small text-muted">{t("help.out1")}</p>
              <p className="t-small text-muted">{t("help.out2")}</p>
              <p className="t-small text-muted">{t("help.out3")}</p>
            </section>
            <section aria-labelledby="sched" className="flex flex-col gap-3 py-1">
              <SectionHeading id="sched">{t("help.schedTitle")}</SectionHeading>
              <p className="t-small text-muted">{t("help.schedBody")}</p>
            </section>
          </>
        }
      />
    </Screen>
  );
}
