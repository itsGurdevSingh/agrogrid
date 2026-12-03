"use client";

import Link from "next/link";
import { useMemo } from "react";
import { FaultsTabs } from "@/components/faults/FaultsTabs";
import { ContactRow } from "@/components/ui/CallButton";
import { LinkButton } from "@/components/ui/Button";
import { Divider, PageHeading, PageRegions, Screen, SectionHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { useFeederViews } from "@/hooks/useFeederViews";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useLanguage } from "@/hooks/useLanguage";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import type { PlannedCut } from "@/lib/planned-cuts";
import { permitCuts } from "@/lib/permits";
import { useOps } from "@/store/opsStore";
import type { Fault, Feeder } from "@/lib/types";
import { MS_PER_HOUR } from "@/lib/schedule-engine";

const RESOLVED_SHOWN = 3;

/** Faults & make-up: open faults first, then recent resolved ones with their make-up. */
export function FaultsScreen() {
  const { lang, t } = useLanguage();
  const fmt = useFormatTime();
  const substationId = useSelectedSubstationId();
  const { state } = useSubstation(substationId);
  const ops = useOps(substationId);
  const { nowMs, all } = useFeederViews();

  const { open, resolved } = useMemo(() => {
    const byRecent = [...state.faults].sort((a, b) => b.outageStartMs - a.outageStartMs);
    return {
      open: byRecent.filter((f) => !f.resolved),
      resolved: byRecent.filter((f) => f.resolved).slice(0, RESOLVED_SHOWN),
    };
  }, [state.faults]);

  const cuts = useMemo(
    () =>
      [...(state.plannedCuts ?? []), ...(nowMs === null ? [] : permitCuts(ops.permits, nowMs))]
        .filter((c) => nowMs !== null && c.endMs > nowMs)
        .sort((a, b) => a.startMs - b.startMs),
    [state.plannedCuts, ops.permits, nowMs],
  );

  const nextWindow = (feederId: string): string | null => {
    const v = all.find((x) => x.feeder.id === feederId);
    if (v?.nextStartMs === undefined) return null;
    return `${fmt.formatTime(v.nextStartMs)}–${fmt.formatTime(v.nextStartMs + 8 * MS_PER_HOUR)}`;
  };

  const whenLabel = (ms: number): string =>
    nowMs !== null && fmt.formatDay(ms) === fmt.formatDay(nowMs) ? t("date.today") : fmt.formatDay(ms);

  const lineman = (feeder: Feeder) => (
    <ContactRow name={feeder.lineman.name} role={t("faults.lineman")} phone={feeder.lineman.phone} />
  );

  const renderCut = (c: PlannedCut) => {
    const feeder = state.feeders[c.feederId];
    if (feeder === undefined) return null;
    const permit = c.kind === "PERMIT";
    const now = nowMs !== null && nowMs >= c.startMs;
    return (
      <article key={c.id} className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-panel p-[18px]">
        <div className="flex flex-wrap items-center gap-2">
          <Pill>{t(permit ? "faults.kindPermit" : "faults.kindScheduled")}</Pill>
          <Pill tone="muted">{t(now ? "faults.cutNow" : "faults.cutUpcoming")}</Pill>
        </div>
        <h2 className="t-section break-words text-ink">{feeder.name[lang]}</h2>
        <p className="t-small text-muted">
          {t("faults.cutWindow", {
            day: whenLabel(c.startMs),
            from: fmt.formatTime(c.startMs),
            to: fmt.formatTime(c.endMs),
          })}
        </p>
        <p className="t-small text-muted">{t(permit ? "faults.cutPermitBody" : "faults.cutScheduledBody")}</p>
        {c.note !== undefined && <p className="t-small break-words text-ink">{c.note}</p>}
        {lineman(feeder)}
      </article>
    );
  };

  const renderOpen = (f: Fault) => {
    const feeder = state.feeders[f.feederId];
    if (feeder === undefined) return null;
    const known = f.category === "KNOWN";
    const window = nextWindow(f.feederId);
    return (
      <article
        key={`${f.feederId}-${f.outageStartMs}`}
        className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-panel p-[18px]"
      >
        <Link href={`/faults/${encodeURIComponent(f.feederId)}`} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Pill>{known ? t("faults.known") : t("faults.unknown")}</Pill>
            <Pill tone="muted">{t("faults.investigating")}</Pill>
          </div>
          <h2 className="t-section break-words text-ink">{feeder.name[lang]}</h2>
          <p className="t-small text-muted">
            {t("faults.reportedAt", { when: `${whenLabel(f.outageStartMs)} · ${fmt.formatTime(f.outageStartMs)}` })}
            {known && f.reason !== undefined ? ` · ${f.reason}` : ""}
          </p>
        </Link>
        <Divider />
        <p className="t-label text-muted">{t("faults.expected")}</p>
        <p className="t-section text-ink">
          {known && f.etaMs !== undefined ? fmt.formatTime(f.etaMs) : t("faults.notConfirmed")}
        </p>
        <p className="t-small text-muted">
          {window !== null ? t("faults.nextShift", { window }) : t("faults.restorationFallback")}
        </p>
        {lineman(feeder)}
      </article>
    );
  };

  const renderResolved = (f: Fault) => {
    const feeder = state.feeders[f.feederId];
    if (feeder === undefined) return null;
    const comp = state.compensation[f.feederId];
    const endMs = f.outageStartMs + f.lostMinutes * 60_000;
    return (
      <article key={`${f.feederId}-${f.outageStartMs}-r`} className="flex min-w-0 flex-col gap-3 py-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="muted">{f.category === "KNOWN" ? t("faults.known") : t("faults.unknown")}</Pill>
          <Pill>{t("faults.resolved")}</Pill>
        </div>
        <Link href={`/faults/${encodeURIComponent(f.feederId)}`} className="flex flex-col gap-3">
          <h2 className="t-section break-words text-ink">
            {f.reason !== undefined && f.reason !== ""
              ? t("faults.reason", { feeder: feeder.name[lang], reason: f.reason })
              : feeder.name[lang]}
          </h2>
          <p className="t-small text-muted">
            {t("faults.resolvedLine", {
              day: whenLabel(f.outageStartMs),
              from: fmt.formatTime(f.outageStartMs),
              to: fmt.formatTime(endMs),
              duration: fmt.formatDuration(f.lostMinutes),
            })}
          </p>
        </Link>
        <Divider />
        <p className="t-label text-ink">{t("faults.makeUpLabel")}</p>
        <p className="t-section text-ink">
          {comp !== undefined
            ? `${fmt.formatDay(comp.startMs)} · ${fmt.formatTime(comp.startMs)}–${fmt.formatTime(comp.endMs)}`
            : t("faults.makeUpPending")}
        </p>
        {lineman(feeder)}
      </article>
    );
  };

  return (
    <Screen>
      <PageHeading title={t("faults.title")} subtitle={t("faults.subtitle")} />
      <PageRegions
        primary={
          <>
            <FaultsTabs active="faults" />
            {nowMs === null ? (
              <p role="status" className="t-small text-muted">
                {t("common.loading")}
              </p>
            ) : open.length === 0 && resolved.length === 0 && cuts.length === 0 ? (
              <p className="t-body text-muted">{t("faults.noFaults")}</p>
            ) : (
              <>
                {open.map(renderOpen)}
                {cuts.length > 0 && (
                  <section aria-labelledby="cuts" className="flex flex-col gap-3">
                    <SectionHeading id="cuts">{t("faults.cutsHeading")}</SectionHeading>
                    {cuts.map(renderCut)}
                  </section>
                )}
                {resolved.map(renderResolved)}
              </>
            )}
          </>
        }
        supporting={
          <>
            <div className="flex flex-col gap-2.5">
              <LinkButton href="/report">{t("faults.reportAction")}</LinkButton>
              <LinkButton href="/reports" variant="outline">
                {t("faults.myReports")}
              </LinkButton>
            </div>
            <section aria-labelledby="before" className="flex flex-col gap-3 py-1">
              <SectionHeading id="before">{t("faults.beforeTitle")}</SectionHeading>
              <p className="t-small text-muted">{t("faults.beforeBody")}</p>
              <Link href="/help" className="t-control text-ink">
                {t("faults.emergency")}
              </Link>
            </section>
          </>
        }
      />
    </Screen>
  );
}

