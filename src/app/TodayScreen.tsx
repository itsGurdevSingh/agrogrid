"use client";

import Link from "next/link";
import { Fragment, useMemo } from "react";
import { ArrowRightIcon, CalendarIcon } from "@/components/icons/mono";
import { FeederRow } from "@/components/today/FeederRow";
import { LivePowerCard } from "@/components/today/LivePowerCard";
import { LinkButton } from "@/components/ui/Button";
import { Divider, SectionHeading } from "@/components/ui/Layout";
import { useFeederViews } from "@/hooks/useFeederViews";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { isLivePhase, type FeederView } from "@/lib/feeder-view";
import { setFeederShownOnToday, useTodayHidden } from "@/store/todayHiddenStore";

function WindowList({ views, nowMs }: { views: readonly FeederView[]; nowMs: number }) {
  return (
    <div className="flex flex-col">
      <Divider />
      {views.map((view) => (
        <Fragment key={view.feeder.id}>
          <div className="py-2.5">
            <FeederRow view={view} nowMs={nowMs} chevron={false} />
          </div>
          <Divider />
        </Fragment>
      ))}
    </div>
  );
}

/**
 * One tab per followed feeder. A tab only chooses what Today shows; following
 * and unfollowing happen on the Feeders page.
 */
function FeederTab({ view, selected }: { view: FeederView; selected: boolean }) {
  const { lang } = useLanguage();
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => setFeederShownOnToday(view.feeder.id, !selected)}
      className={`t-control inline-flex min-h-11 items-center gap-2 rounded-lg px-[13px] py-2.5 text-left ${
        selected ? "bg-ink text-on-ink" : "border border-line bg-panel text-ink"
      }`}
    >
      <span aria-hidden="true" className={selected ? "" : "text-muted"}>
        {selected ? "✓" : "+"}
      </span>
      <span className="min-w-0 break-words">{view.feeder.name[lang]}</span>
    </button>
  );
}

/**
 * Today: tabs for the followed feeders, big cards for the selected feeders that
 * have power now (a grid on desktop, a swipeable row on mobile), then the next
 * power windows of the selected feeders that are off.
 */
export function TodayScreen() {
  const { t, lang } = useLanguage();
  const fmt = useFormatTime();
  const { nowMs, followed } = useFeederViews();
  const hidden = useTodayHidden();

  const model = useMemo(() => {
    const hiddenSet = new Set<string>(hidden);
    const shown = followed.filter((v) => !hiddenSet.has(v.feeder.id));
    return {
      shown,
      live: shown.filter((v) => isLivePhase(v.phase)),
      next: shown.filter((v) => !isLivePhase(v.phase)),
      hiddenSet,
    };
  }, [followed, hidden]);

  const subtitle = nowMs === null ? "" : `${fmt.formatDay(nowMs)} · ${fmt.formatTime(nowMs)}`;
  const count = (n: number): string => (n === 1 ? t("today.feederOne") : t("today.feedersCount", { n }));

  return (
    <div className="flex min-w-0 flex-col gap-5 px-5 pt-6 pb-5 md:gap-6 md:px-10 md:pt-9 md:pb-7">
      <header className="flex min-w-0 flex-col items-start gap-1.5">
        <h1 className="t-title text-ink">{t("today.title")}</h1>
        <p className="t-small text-muted md:text-[15px] md:leading-[19px]">{subtitle}</p>
      </header>

      {nowMs === null ? (
        <p role="status" className="t-small text-muted">
          {t("common.loading")}
        </p>
      ) : followed.length === 0 ? (
        <div className="flex max-w-xl flex-col items-start gap-4">
          <p className="t-body text-muted">{t("today.noFeeders")}</p>
          <LinkButton href="/feeders/find">{t("feeders.add")}</LinkButton>
        </div>
      ) : (
        <>
          <section aria-labelledby="my-feeders" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <h2 id="my-feeders" className="t-section min-w-0 text-ink">
                {t("today.myFeeders")}
              </h2>
              <div className="flex flex-wrap items-center gap-x-4">
                <p className="t-small shrink-0 text-muted">{t("today.selectedCount", { n: model.shown.length })}</p>
                <Link
                  href="/schedule"
                  className="t-control inline-flex h-11 items-center gap-1.5 rounded-[9px] px-0.5 text-ink"
                >
                  <CalendarIcon />
                  <span className="whitespace-nowrap">{t("today.weeklyLink")}</span>
                  <ArrowRightIcon />
                </Link>
              </div>
            </div>
            <div role="group" aria-label={t("today.feederChoicesLabel")} className="flex flex-wrap items-center gap-2">
              {followed.map((v) => (
                <FeederTab key={v.feeder.id} view={v} selected={!model.hiddenSet.has(v.feeder.id)} />
              ))}
            </div>
          </section>

          {model.shown.length === 0 ? (
            <p className="t-body text-muted">{t("today.noneSelected")}</p>
          ) : (
            <>
              <section aria-labelledby="current-windows" className="flex flex-col gap-3">
                <SectionHeading id="current-windows" meta={count(model.live.length)}>
                  {t("today.currentPowerWindows")}
                </SectionHeading>
                {model.live.length === 0 ? (
                  (() => {
                    // Nothing on now: say plainly when the next power comes, on a big card.
                    const soonest = model.next
                      .filter((v) => v.nextStartMs !== undefined)
                      .sort((a, b) => (a.nextStartMs ?? 0) - (b.nextStartMs ?? 0))[0];
                    if (soonest === undefined || soonest.nextStartMs === undefined || nowMs === null) {
                      return <p className="t-body text-muted">{t("today.noLive")}</p>;
                    }
                    const minutes = Math.max(0, Math.round((soonest.nextStartMs - nowMs) / 60_000));
                    return (
                      <div className="flex flex-col gap-1.5 rounded-xl bg-hero p-4 text-hero-ink md:p-5">
                        <p className="t-label text-hero-muted">{t("today.nextPowerTitle")}</p>
                        <p className="text-[24px] leading-8 font-semibold tabular-nums">
                          {t("today.nextPowerLine", { feeder: soonest.feeder.name[lang], time: fmt.formatTime(soonest.nextStartMs) })}
                        </p>
                        <p className="t-body tabular-nums text-hero-muted">
                          {t("today.nextPowerIn", { duration: fmt.formatCountdown(minutes) })}. {t("today.noLive")}
                        </p>
                      </div>
                    );
                  })()
                ) : (
                  <div
                    role="group"
                    aria-label={t("today.currentPowerWindows")}
                    tabIndex={0}
                    className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 md:-mx-10 md:scroll-px-10 md:px-10 lg:mx-0 lg:grid lg:grid-cols-2 lg:gap-6 lg:overflow-visible lg:px-0 lg:pb-0"
                  >
                    {model.live.map((v) => (
                      <div
                        key={v.feeder.id}
                        className={`snap-start ${model.live.length > 1 ? "w-[86%] shrink-0 md:w-[60%]" : "w-full"} lg:w-auto`}
                      >
                        <LivePowerCard view={v} nowMs={nowMs} dense />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {model.next.length > 0 && (
                <section aria-labelledby="next-windows" className="flex flex-col gap-3">
                  <SectionHeading id="next-windows" meta={count(model.next.length)}>
                    {t("today.nextPowerWindows")}
                  </SectionHeading>
                  <WindowList views={model.next} nowMs={nowMs} />
                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
