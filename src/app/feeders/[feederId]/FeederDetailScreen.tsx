"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FollowSheet, MainFeederSheet } from "@/components/feeders/FeederDialogs";
import { faultAheadNote } from "@/components/today/FeederRow";
import { useWhenLabel } from "@/components/today/LivePowerCard";
import { Button, LinkButton } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Layout";
import { useFeederViews } from "@/hooks/useFeederViews";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import type { FeederView } from "@/lib/feeder-view";
import { getSubstation } from "@/lib/seed";
import type { FeederId } from "@/lib/types";

function PowerSentence({ view, nowMs }: { view: FeederView; nowMs: number }) {
  const { t } = useLanguage();
  const fmt = useFormatTime();
  const when = useWhenLabel(nowMs);
  const endTime = fmt.formatTime(view.span?.endMs ?? nowMs);
  const later =
    view.upcomingCut === undefined
      ? ""
      : ` ${t(view.upcomingCut.kind === "PERMIT" ? "detail.permitLater" : "detail.cutLater", {
          from: fmt.formatTime(view.upcomingCut.startMs),
          to: fmt.formatTime(view.upcomingCut.endMs),
        })}`;
  switch (view.phase) {
    case "ON":
      return <>{t("detail.powerEnds", { time: endTime }) + later}</>;
    case "MAKE_UP":
      return <>{t("detail.makeUpNow", { time: endTime }) + later}</>;
    case "CUT_SCHEDULED":
      return <>{t("detail.cutNow", { time: endTime })}</>;
    case "CUT_PERMIT":
      return <>{t("detail.permitNow", { time: endTime })}</>;
    case "FAULT_AHEAD":
      return (
        <>
          {`${view.nextStartMs === undefined ? t("detail.powerOffRest") : t("detail.faultAhead", { time: when(view.nextStartMs) })} ${faultAheadNote(view, t, fmt.formatTime)}`}
        </>
      );
    case "FAULT_KNOWN":
      return <>{t("detail.faultBack", { time: endTime })}</>;
    case "FAULT_UNKNOWN":
      return <>{t("detail.faultActive")}</>;
    case "OFF":
      return (
        <>
          {view.nextStartMs !== undefined
            ? t("detail.powerOffNext", { time: when(view.nextStartMs) })
            : t("detail.powerOffRest")}
        </>
      );
  }
}
/** Feeder detail: current power, schedule links, and following controls. */
export function FeederDetailScreen({ feederId }: { feederId: FeederId }) {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const { nowMs, all, followed, main, followedIds } = useFeederViews();
  const substation = getSubstation(useSelectedSubstationId());
  const [sheet, setSheet] = useState<"follow" | "main" | null>(null);
  const followRef = useRef<HTMLButtonElement>(null);
  const mainRef = useRef<HTMLButtonElement>(null);

  const view = all.find((v) => v.feeder.id === feederId);

  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push("/feeders");
  };

  const nav = (
    <div className="flex flex-wrap items-start gap-2">
      <Button variant="panel" onClick={goBack}>
        {t("common.back")}
      </Button>
      <LinkButton href="/" variant="panel">
        {t("today.title")}
      </LinkButton>
    </div>
  );

  if (nowMs === null || view === undefined) {
    return (
      <div className="flex flex-col gap-4 px-5 pt-6 pb-5 md:px-10 md:pt-9">
        {nav}
        <p role={nowMs === null ? "status" : undefined} className="t-body text-muted">
          {nowMs === null ? t("common.loading") : t("detail.notFound")}
        </p>
      </div>
    );
  }

  const isFollowed = followedIds.has(view.feeder.id);

  return (
    <div className="flex flex-col gap-4 px-5 pt-6 pb-5 md:px-10 md:pt-9 md:pb-7">
      {nav}
      <p className="t-label text-muted">{t("detail.eyebrow")}</p>
      <h1 className="t-title min-w-0 break-words text-ink">{view.feeder.name[lang]}</h1>
      <p className="t-small text-muted">{substation?.name[lang] ?? ""}</p>

      <section
        aria-label={t("detail.currentInfo")}
        className="flex flex-col gap-2 rounded-[10px] border border-line bg-hero p-4 text-hero-ink"
      >
        <p className="t-label">{t("detail.currentInfo")}</p>
        <p className="t-section break-words">
          <PowerSentence view={view} nowMs={nowMs} />
        </p>
      </section>

      <Panel className="!gap-[9px] !rounded-[10px] !p-4">
        <h2 className="t-section text-ink">{t("detail.scheduleTitle")}</h2>
        <p className="t-small text-muted">{t("detail.scheduleBody")}</p>
        <div className="flex flex-wrap gap-2">
          <LinkButton href={`/schedule?feeder=${encodeURIComponent(view.feeder.id)}`} variant="panel">
            {t("detail.openWeekly")}
          </LinkButton>
          <LinkButton href={`/faults/${encodeURIComponent(view.feeder.id)}`} variant="panel">
            {t("detail.faultsMakeUp")}
          </LinkButton>
        </div>
      </Panel>

      <Panel className="!gap-[9px] !rounded-[10px] !p-4">
        <h2 className="t-section text-ink">{t("detail.manage")}</h2>
        <p className="t-label text-muted">{t("detail.yourMain")}</p>
        <p className="t-control text-ink">{main?.feeder.name[lang] ?? t("detail.noMain")}</p>
        <div className="flex flex-wrap gap-2">
          <button
            ref={followRef}
            type="button"
            onClick={() => setSheet("follow")}
            className="t-control inline-flex min-h-11 items-center rounded-[10px] border border-line bg-ink px-3 py-2.5 text-left text-on-ink"
          >
            {t(isFollowed ? "detail.unfollowThis" : "detail.followThis")}
          </button>
          <button
            ref={mainRef}
            type="button"
            onClick={() => setSheet("main")}
            className="t-control inline-flex min-h-11 items-center rounded-[10px] border border-line bg-panel px-3 py-2.5 text-left text-ink"
          >
            {t("detail.chooseMain")}
          </button>
          <Link
            href="/alerts"
            className="t-control inline-flex min-h-11 items-center rounded-[10px] border border-line bg-panel px-3 py-2.5 text-ink"
          >
            {t("detail.manageAlerts")}
          </Link>
        </div>
      </Panel>

      <FollowSheet
        feeder={view.feeder}
        mode={isFollowed ? "unfollow" : "follow"}
        open={sheet === "follow"}
        onClose={() => setSheet(null)}
        returnFocusRef={followRef}
      />
      <MainFeederSheet
        followed={followed}
        mainId={main?.feeder.id}
        open={sheet === "main"}
        onClose={() => setSheet(null)}
        returnFocusRef={mainRef}
      />
    </div>
  );
}




