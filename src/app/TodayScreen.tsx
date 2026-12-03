"use client";

import { Fragment, useMemo, useState } from "react";
import { FeederRow } from "@/components/today/FeederRow";
import { LivePowerCard } from "@/components/today/LivePowerCard";
import { PowerFilterControl } from "@/components/today/PowerFilter";
import { LinkButton } from "@/components/ui/Button";
import { Divider, PageHeading, PageRegions, Screen, SectionHeading, SoftPanel } from "@/components/ui/Layout";
import { useFeederViews } from "@/hooks/useFeederViews";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { matchesPowerFilter, type FeederView, type PowerFilter } from "@/lib/feeder-view";
import Link from "next/link";

function isCurrent(view: FeederView): boolean {
  return view.phase === "ON" || view.phase === "MAKE_UP" || view.phase === "FAULT_KNOWN";
}

function FeederList({ views, nowMs }: { views: readonly FeederView[]; nowMs: number }) {
  return (
    <div className="flex flex-col gap-3">
      <Divider />
      {views.map((view) => (
        <Fragment key={view.feeder.id}>
          <FeederRow view={view} nowMs={nowMs} />
          <Divider />
        </Fragment>
      ))}
    </div>
  );
}
/** Today: live power for the main feeder, other followed feeders, outage notice. */
export function TodayScreen() {
  const { lang, t } = useLanguage();
  const fmt = useFormatTime();
  const { nowMs, followed, main } = useFeederViews();
  const [filter, setFilter] = useState<PowerFilter>("ALL");

  const model = useMemo(() => {
    if (nowMs === null) return null;
    const matching =
      filter === "ALL" ? followed : followed.filter((v) => matchesPowerFilter(v, filter, nowMs));
    // The hero is the main feeder when it matches, otherwise the first match.
    const hero =
      filter === "ALL"
        ? main
        : (matching.find((v) => v.feeder.id === main?.feeder.id) ?? matching[0]);
    const rest = followed.filter((v) => v.feeder.id !== hero?.feeder.id);
    const currentRest = rest.filter(isCurrent);
    const fault = followed.find((v) => v.phase === "FAULT_KNOWN" || v.phase === "FAULT_UNKNOWN");
    const grid = hero !== undefined && currentRest.length > 0 && isCurrent(hero);
    return { hero, rest, currentRest, fault, grid, noMatch: filter !== "ALL" && matching.length === 0 };
  }, [nowMs, followed, main, filter]);

  const subtitle = nowMs === null ? "" : `${fmt.formatDay(nowMs)} · ${fmt.formatTime(nowMs)}`;

  return (
    <Screen>
      <PageHeading
        title={t("today.title")}
        subtitle={subtitle}
        action={followed.length > 0 ? <PowerFilterControl value={filter} onChange={setFilter} /> : undefined}
      />

      {model === null || nowMs === null ? (
        <p role="status" className="t-small text-muted">
          {t("common.loading")}
        </p>
      ) : followed.length === 0 ? (
        <div className="flex max-w-xl flex-col items-start gap-4">
          <p className="t-body text-muted">{t("today.noFeeders")}</p>
          <LinkButton href="/feeders/find">{t("feeders.add")}</LinkButton>
        </div>
      ) : (
        <PageRegions
          primary={
            <>
              {model.noMatch && <p className="t-body text-muted">{t("today.noMatch")}</p>}
              {model.grid && model.hero !== undefined ? (
                <section aria-labelledby="current-windows" className="flex flex-col gap-3">
                  <SectionHeading id="current-windows" meta={t("today.feedersCount", { n: 1 + model.currentRest.length })}>
                    {t("today.currentPowerWindows")}
                  </SectionHeading>
                  <div className="grid grid-cols-1 gap-4 md:gap-6 xl:grid-cols-2">
                    {[model.hero, ...model.currentRest].map((v) => (
                      <LivePowerCard
                        key={v.feeder.id}
                        view={v}
                        nowMs={nowMs}
                        eyebrow={v.feeder.id === main?.feeder.id ? "main" : "followed"}
                      />
                    ))}
                  </div>
                </section>
              ) : (
                model.hero !== undefined && (
                  <LivePowerCard
                    view={model.hero}
                    nowMs={nowMs}
                    eyebrow={model.hero.feeder.id === main?.feeder.id ? "main" : "followed"}
                  />
                )
              )}

              {(() => {
                const list = model.grid ? model.rest.filter((v) => !isCurrent(v)) : model.rest;
                if (list.length === 0) return null;
                return (
                  <section aria-labelledby="other-followed" className="flex flex-col gap-3">
                    <SectionHeading
                      id="other-followed"
                      meta={model.grid ? t("today.feedersCount", { n: list.length }) : undefined}
                    >
                      {t(model.grid ? "today.nextPowerWindows" : "today.otherFollowed")}
                    </SectionHeading>
                    <FeederList views={list} nowMs={nowMs} />
                  </section>
                );
              })()}
            </>
          }
          supporting={
            <>
              {model.fault !== undefined && (
                <SoftPanel>
                  <p className="t-row">
                    {t(model.fault.phase === "FAULT_KNOWN" ? "today.cutOn" : "today.faultOn", {
                      feeder: model.fault.feeder.name[lang],
                    })}
                  </p>
                  <p className="t-small text-muted">
                    {model.fault.phase === "FAULT_KNOWN" && model.fault.span !== undefined
                      ? t("today.backAt", { time: fmt.formatTime(model.fault.span.endMs) })
                      : t("today.restorationUnknown")}
                  </p>
                  <Link
                    href={`/faults/${encodeURIComponent(model.fault.feeder.id)}`}
                    className="t-control flex min-h-11 items-center rounded-lg text-ink"
                  >
                    {t("today.faultDetails")}
                  </Link>
                </SoftPanel>
              )}
              <LinkButton href="/report" variant="outline" className="hidden lg:flex">
                {t("today.reportProblem")}
              </LinkButton>
              <LinkButton href="/feeders/find" variant="ghost" className="hidden md:inline-flex">
                {t("today.browseNearby")}
              </LinkButton>
            </>
          }
        />
      )}
    </Screen>
  );
}

