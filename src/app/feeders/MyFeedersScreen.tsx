"use client";

import Link from "next/link";
import { Fragment, useRef, useState } from "react";
import { followFeeder } from "@/components/feeders/feeder-actions";
import { FeederTabs } from "@/components/feeders/FeederTabs";
import { FollowSheet } from "@/components/feeders/FeederDialogs";
import { RowShell, statusPillText, useRowSubtitle } from "@/components/today/FeederRow";
import { LinkButton } from "@/components/ui/Button";
import { Divider, PageHeading, PageRegions, Screen, SectionHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { useAreaLabel } from "@/hooks/useAreaLabel";
import { useFeederViews } from "@/hooks/useFeederViews";
import { useLanguage } from "@/hooks/useLanguage";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import type { FeederView } from "@/lib/feeder-view";
import { getSubstation } from "@/lib/seed";
import type { Feeder } from "@/lib/types";

/** One feeder row: link to its page, plus a direct Follow / Following button. */
function ListRow({
  view,
  nowMs,
  following,
  onUnfollow,
}: {
  view: FeederView;
  nowMs: number;
  following: boolean;
  onUnfollow: (feeder: Feeder, trigger: HTMLElement) => void;
}) {
  const { lang, t } = useLanguage();
  const subtitle = useRowSubtitle();
  const name = view.feeder.name[lang];
  const label = t(following ? "detail.following" : "detail.follow");
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Link
        href={`/feeders/${encodeURIComponent(view.feeder.id)}`}
        className="flex min-h-[52px] min-w-0 flex-1 items-center gap-2.5 text-left"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="t-row break-words text-ink">{name}</span>
          <span className="t-small break-words whitespace-pre-line text-muted">{subtitle(view, nowMs)}</span>
        </span>
        <Pill>{statusPillText(view, t, nowMs)}</Pill>
      </Link>
      <button
        type="button"
        aria-label={`${name}: ${label}`}
        aria-pressed={following}
        onClick={(e) => {
          if (following) onUnfollow(view.feeder, e.currentTarget);
          else followFeeder(view.feeder.id);
        }}
        className={`t-control flex min-h-11 min-w-[88px] shrink-0 items-center justify-center rounded-lg px-3 py-2 ${
          following ? "border border-line bg-panel text-ink" : "bg-ink text-on-ink"
        }`}
      >
        {following ? `\u2713 ${label}` : label}
      </button>
    </div>
  );
}

/** My feeders: every feeder of the area in one list, with direct Follow / Following buttons. */
export function MyFeedersScreen() {
  const { lang, t } = useLanguage();
  const { nowMs, all, followedIds } = useFeederViews();
  const place = useAreaLabel();
  const substation = getSubstation(useSelectedSubstationId());
  const substationName = substation?.name[lang] ?? place;
  const [unfollowing, setUnfollowing] = useState<Feeder | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const ordered = [
    ...all.filter((v) => followedIds.has(v.feeder.id)),
    ...all.filter((v) => !followedIds.has(v.feeder.id)),
  ];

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
              <section aria-labelledby="all-feeders" className="flex flex-col gap-3 py-1">
                <SectionHeading id="all-feeders">{t("feeders.allIn", { name: substationName })}</SectionHeading>
                {followedIds.size === 0 && <p className="t-body text-muted">{t("feeders.followingNone")}</p>}
                {ordered.map((v, i) => (
                  <Fragment key={v.feeder.id}>
                    {i > 0 && <Divider />}
                    <ListRow
                      view={v}
                      nowMs={nowMs}
                      following={followedIds.has(v.feeder.id)}
                      onUnfollow={(feeder, trigger) => {
                        returnFocusRef.current = trigger;
                        setUnfollowing(feeder);
                      }}
                    />
                  </Fragment>
                ))}
              </section>
            )}
            <LinkButton href="/feeders/find" className="w-full">
              {t("feeders.add")}
            </LinkButton>
            {unfollowing !== null && (
              <FollowSheet
                feeder={unfollowing}
                mode="unfollow"
                open
                onClose={() => setUnfollowing(null)}
                returnFocusRef={returnFocusRef}
              />
            )}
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
