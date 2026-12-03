"use client";

import Link from "next/link";
import { Fragment, useMemo, useRef, useState } from "react";
import { followFeeder } from "@/components/feeders/feeder-actions";
import { FollowSheet } from "@/components/feeders/FeederDialogs";
import { ArrowRightIcon, CalendarIcon } from "@/components/icons/mono";
import { FeederRow } from "@/components/today/FeederRow";
import { LivePowerCard } from "@/components/today/LivePowerCard";
import { PowerFilterControl } from "@/components/today/PowerFilter";
import { LinkButton } from "@/components/ui/Button";
import { Divider, SectionHeading } from "@/components/ui/Layout";
import { useFeederViews } from "@/hooks/useFeederViews";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { matchesPowerFilter, type FeederView, type PowerFilter } from "@/lib/feeder-view";

/** A followed feeder has power now (or a known cut inside its shift): it gets a live card. */
function isCurrent(view: FeederView): boolean {
  return (
    view.phase === "ON" ||
    view.phase === "MAKE_UP" ||
    view.phase === "CUT_SCHEDULED" ||
    view.phase === "CUT_PERMIT" ||
    view.phase === "FAULT_KNOWN"
  );
}

function WindowList({ views, nowMs }: { views: readonly FeederView[]; nowMs: number }) {
  return (
    <div className="flex flex-col">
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

/** One chip of the "My feeders" selector: tap to follow or unfollow. */
function FeederChoice({ view, selected, onUnfollow }: { view: FeederView; selected: boolean; onUnfollow: (v: FeederView, opener: HTMLElement) => void }) {
  const { lang } = useLanguage();
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={(e) => (selected ? onUnfollow(view, e.currentTarget) : followFeeder(view.feeder.id))}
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
 * Today: heading and shortcuts, the "My feeders" selector, the feeders that
 * have power now as live cards, then the next power windows.
 */
export function TodayScreen() {
  const { lang, t } = useLanguage();
  const fmt = useFormatTime();
  const { nowMs, all, followed, main, followedIds } = useFeederViews();
  const [filter, setFilter] = useState<PowerFilter>("ALL");
  const [unfollowTarget, setUnfollowTarget] = useState<FeederView | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const askUnfollow = (v: FeederView, opener: HTMLElement) => {
    openerRef.current = opener;
    setUnfollowTarget(v);
  };

  const model = useMemo(() => {
    if (nowMs === null) return null;
    const shown = followed.filter((v) => matchesPowerFilter(v, filter, nowMs));
    // Main feeder first, then queue order.
    const ordered = [...shown].sort(
      (a, b) => Number(b.feeder.id === main?.feeder.id) - Number(a.feeder.id === main?.feeder.id),
    );
    const current = ordered.filter(isCurrent);
    const next = ordered.filter((v) => !isCurrent(v));
    // With nothing powered, the main feeder still gets a card so the screen answers "what now".
    const lead = current.length === 0 ? ordered.find((v) => v.feeder.id === main?.feeder.id) : undefined;
    return {
      shown,
      current,
      lead,
      next: lead === undefined ? next : next.filter((v) => v.feeder.id !== lead.feeder.id),
    };
  }, [nowMs, followed, main, filter]);

  const subtitle = nowMs === null ? "" : `${fmt.formatDay(nowMs)} · ${fmt.formatTime(nowMs)}`;
  const count = (n: number): string => (n === 1 ? t("today.feederOne") : t("today.feedersCount", { n }));
  const eyebrowOf = (v: FeederView): "main" | "followed" => (v.feeder.id === main?.feeder.id ? "main" : "followed");

  return (
    <div className="flex min-w-0 flex-col gap-5 px-5 pt-6 pb-5 md:gap-6 md:px-10 md:pt-9 md:pb-7">
      <header className="flex min-w-0 flex-col items-start gap-1.5">
        <h1 className="t-title text-ink">{t("today.title")}</h1>
        <p className="t-small text-muted md:text-[15px] md:leading-[19px]">{subtitle}</p>
        <div className="flex flex-wrap items-center gap-3">
          {followed.length > 0 && nowMs !== null && (
            <PowerFilterControl value={filter} onChange={setFilter} />
          )}
          <Link
            href="/schedule"
            className="t-control inline-flex h-11 items-center gap-1.5 rounded-[9px] px-0.5 text-ink"
          >
            <CalendarIcon />
            <span className="whitespace-nowrap">{t("today.weeklyLink")}</span>
            <ArrowRightIcon />
          </Link>
        </div>        {main !== undefined && (
          <p className="t-small flex gap-1.5 whitespace-nowrap">
            <span className="text-muted">{t("today.mainLine")}</span>
            <span className="min-w-0 truncate text-ink">{main.feeder.name[lang]}</span>
          </p>
        )}
      </header>

      {nowMs === null || model === null ? (
        <p role="status" className="t-small text-muted">
          {t("common.loading")}
        </p>
      ) : (
        <>
          <section aria-labelledby="my-feeders" className="flex flex-col gap-3">
            <SectionHeading id="my-feeders" meta={t("today.selectedCount", { n: followedIds.size })}>
              {t("today.myFeeders")}
            </SectionHeading>
            <div role="group" aria-label={t("today.feederChoicesLabel")} className="flex flex-wrap items-center gap-2">
              {all.map((v) => (
                <FeederChoice key={v.feeder.id} view={v} selected={followedIds.has(v.feeder.id)} onUnfollow={askUnfollow} />
              ))}
            </div>
          </section>

          {followed.length === 0 ? (
            <div className="flex max-w-xl flex-col items-start gap-4">
              <p className="t-body text-muted">{t("today.noFeeders")}</p>
              <LinkButton href="/feeders/find">{t("feeders.add")}</LinkButton>
            </div>
          ) : (
            <>
              {filter !== "ALL" && model.shown.length === 0 && (
                <p className="t-body text-muted">{t("today.noMatch")}</p>
              )}

              {(model.current.length > 0 || model.lead !== undefined) && (
                <section aria-labelledby="current-windows" className="flex flex-col gap-3">
                  <SectionHeading
                    id="current-windows"
                    meta={model.current.length > 0 ? count(model.current.length) : undefined}
                  >
                    {t(model.current.length > 0 ? "today.currentPowerWindows" : "today.mainFeederTitle")}
                  </SectionHeading>
                  <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-2">
                    {(model.current.length > 0 ? model.current : model.lead !== undefined ? [model.lead] : []).map((v) => (
                      <LivePowerCard key={v.feeder.id} view={v} nowMs={nowMs} eyebrow={eyebrowOf(v)} dense />
                    ))}
                  </div>
                </section>
              )}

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
      {unfollowTarget !== null && (
        <FollowSheet
          feeder={unfollowTarget.feeder}
          mode="unfollow"
          open
          onClose={() => setUnfollowTarget(null)}
          returnFocusRef={openerRef}
        />
      )}
    </div>
  );
}





