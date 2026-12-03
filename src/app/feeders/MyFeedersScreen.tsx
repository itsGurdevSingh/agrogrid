"use client";

import Link from "next/link";
import { Fragment } from "react";
import { FeederTabs } from "@/components/feeders/FeederTabs";
import { RowShell } from "@/components/today/FeederRow";
import { LinkButton } from "@/components/ui/Button";
import { Divider, PageHeading, PageRegions, Screen, SectionHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { useAreaLabel } from "@/hooks/useAreaLabel";
import { useFeederViews } from "@/hooks/useFeederViews";
import { useLanguage } from "@/hooks/useLanguage";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { getSubstation } from "@/lib/seed";

/** My feeders: the followed feeders with their power state, plus the rest of the substation. */
export function MyFeedersScreen() {
  const { lang, t } = useLanguage();
  const { nowMs, all, followed, main, followedIds } = useFeederViews();
  const place = useAreaLabel();
  const substation = getSubstation(useSelectedSubstationId());
  const substationName = substation?.name[lang] ?? place;
  const others = all.filter((v) => !followedIds.has(v.feeder.id));

  return (
    <Screen>
      <PageHeading title={t("feeders.myTitle")} subtitle={t("feeders.mySubtitle")} />
      <PageRegions
        primary={
          <>
            <FeederTabs active="my" />
            {nowMs === null ? (
              <p role="status" className="t-small text-muted">
                {t("common.loading")}
              </p>
            ) : (
              <section aria-labelledby="following" className="flex flex-col gap-3 py-1">
                <SectionHeading id="following">{t("feeders.following")}</SectionHeading>
                {followed.length === 0 && <p className="t-body text-muted">{t("feeders.followingNone")}</p>}
                {followed.map((v, i) => (
                  <Fragment key={v.feeder.id}>
                    {i > 0 && <Divider />}
                    <RowShell
                      href={`/feeders/${encodeURIComponent(v.feeder.id)}`}
                      title={v.feeder.name[lang]}
                      subtitle={
                        v.feeder.id === main?.feeder.id
                          ? t("feeders.mainSub", { place })
                          : substationName
                      }
                      pill={
                        <Pill>
                          {t(v.phase === "ON" || v.phase === "MAKE_UP" ? "st.ON" : "st.OFF")}
                        </Pill>
                      }
                    />
                  </Fragment>
                ))}
                {others.map((v) => (
                  <Link
                    key={v.feeder.id}
                    href={`/feeders/${encodeURIComponent(v.feeder.id)}`}
                    className="t-control flex min-h-11 w-full items-center rounded-[10px] border border-line bg-panel px-3 py-2.5 text-ink"
                  >
                    <span className="min-w-0 flex-1 break-words">{v.feeder.name[lang]}</span>
                    <span aria-hidden="true">›</span>
                  </Link>
                ))}
              </section>
            )}
            <LinkButton href="/feeders/find" className="w-full">
              {t("feeders.add")}
            </LinkButton>
          </>
        }
        supporting={
          <section aria-labelledby="notif" className="flex flex-col gap-3">
            <SectionHeading id="notif">{t("feeders.notifications")}</SectionHeading>
            <RowShell
              href="/alerts"
              title={t("feeders.manageAlerts")}
              subtitle={t("feeders.manageAlertsSub")}
            />
          </section>
        }
      />
    </Screen>
  );
}
