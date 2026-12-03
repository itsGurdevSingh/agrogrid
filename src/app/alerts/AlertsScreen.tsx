"use client";

import Link from "next/link";
import { Fragment, useEffect, useSyncExternalStore } from "react";
import { AlertTypeSwitches } from "@/components/alerts/AlertTypeSwitches";
import { FaultsTabs } from "@/components/faults/FaultsTabs";
import { Divider, PageHeading, PageRegions, Screen, SectionHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { SwitchGraphic } from "@/components/ui/Switch";
import { useAlerts } from "@/hooks/useAlerts";
import { useFeederViews } from "@/hooks/useFeederViews";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import type { AlertEvent } from "@/lib/alerts";
import { markAllRead } from "@/store/notificationStore";
import {
  getServerSubscriptions,
  getSubscriptions,
  subscribeSubscriptions,
  toggleFeederSubscription,
} from "@/store/subscriptionStore";

/** Alerts: updates from followed feeders, plus a mute switch per feeder. */
export function AlertsScreen() {
  const { lang, t } = useLanguage();
  const fmt = useFormatTime();
  const substationId = useSelectedSubstationId();
  const { alerts } = useAlerts();
  const { nowMs, followed, all } = useFeederViews();
  const subscribed = useSyncExternalStore(subscribeSubscriptions, getSubscriptions, getServerSubscriptions);

  // New pills stay visible while the page is open; they clear when the farmer leaves.
  useEffect(() => () => markAllRead(substationId), [substationId]);

  const newestFirst = [...alerts].reverse();
  const todayLabel = nowMs === null ? "" : fmt.formatDay(nowMs);
  const today = newestFirst.filter((a) => fmt.formatDay(a.atMs) === todayLabel);
  const earlier = newestFirst.filter((a) => fmt.formatDay(a.atMs) !== todayLabel);
  const nameOf = (id: string): string => all.find((v) => v.feeder.id === id)?.feeder.name[lang] ?? id;

  const row = (a: AlertEvent, isToday: boolean) => (
    <div key={a.id} className="flex min-h-[43px] items-center gap-2">
      <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <p className="t-row break-words text-ink">{t(`alerts.type.${a.type}` as "alerts.type.ACTIVE")}</p>
        <p className="t-small break-words text-muted">
          {nameOf(a.feederId)} · {isToday ? fmt.formatTime(a.atMs) : `${fmt.formatDate(a.atMs)}, ${fmt.formatTime(a.atMs)}`}
        </p>
      </div>
      {!a.read && <Pill>{t("alerts.new")}</Pill>}
    </div>
  );

  const group = (title: string, id: string, items: AlertEvent[], isToday: boolean) =>
    items.length === 0 ? null : (
      <section aria-labelledby={id} className="flex flex-col gap-3 py-1">
        <SectionHeading id={id}>{title}</SectionHeading>
        {items.map((a, i) => (
          <Fragment key={a.id}>
            {i > 0 && <Divider />}
            {row(a, isToday)}
          </Fragment>
        ))}
      </section>
    );

  return (
    <Screen>
      <PageHeading title={t("alerts.title")} subtitle={t("alerts.subtitle")} />
      <PageRegions
        primary={
          <>
            <FaultsTabs active="alerts" />
            {alerts.length === 0 ? (
              <p className="t-body text-muted">{t("alerts.empty")}</p>
            ) : (
              <>
                {group(t("alerts.today"), "alerts-today", today, true)}
                {group(t("alerts.earlier"), "alerts-earlier", earlier, false)}
              </>
            )}
          </>
        }
        supporting={
          <>
          <section aria-labelledby="feeder-notifs" className="flex flex-col gap-3 py-1">
            <SectionHeading id="feeder-notifs">{t("alerts.feederNotifs")}</SectionHeading>
            {followed.length === 0 && <p className="t-small text-muted">{t("alerts.noFollowed")}</p>}
            {followed.map((v, i) => {
              const on = subscribed.has(v.feeder.id);
              return (
                <Fragment key={v.feeder.id}>
                  {i > 0 && <Divider />}
                  <div className="flex min-h-[43px] items-center gap-2">
                    <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
                      <p className="t-row break-words text-ink">{v.feeder.name[lang]}</p>
                      <p className="t-small text-muted">{t("alerts.feederSub")}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={`${v.feeder.name[lang]}: ${t(on ? "alerts.switchOn" : "alerts.switchOff")}`}
                      onClick={() => toggleFeederSubscription(v.feeder.id)}
                      className="flex min-h-11 shrink-0 items-center gap-[7px]"
                    >
                      <span className="t-label whitespace-nowrap text-ink">{t(on ? "common.on" : "common.off")}</span>
                      <SwitchGraphic on={on} />
                    </button>
                  </div>
                </Fragment>
              );
            })}
            <p className="t-small text-muted">{t("alerts.muteHint")}</p>
            <Link href="/settings" className="t-control text-ink">
              {t("alerts.prefs")}
            </Link>
          </section>
          <AlertTypeSwitches />
          </>
        }
      />
    </Screen>
  );
}
