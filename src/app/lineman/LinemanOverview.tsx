"use client";

import Link from "next/link";
import { ChartLegend, SupplyChart, type ChartRow } from "@/components/chart/SupplyChart";
import { KIND_LABELS, dayStartOf, feederDaySegments, phaseText, segmentSummary } from "@/components/staff/chart-data";
import { LogFaultForm } from "@/components/staff/LogFaultForm";
import { Section } from "@/components/staff/forms";
import { permitStatusWord } from "@/components/staff/permit-ui";
import { useStaff } from "@/components/staff/useStaff";
import { PageHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { useFeederViews } from "@/hooks/useFeederViews";
import { isLivePhase } from "@/lib/feeder-view";
import { getSubstation } from "@/lib/seed";
import { useStaffPrefs } from "@/store/staffPrefsStore";

/** Lineman home: their feeders now and today, their permits, and a fault report beside them. */
export function LinemanOverview() {
  const { user, ops, nowMs, fmt, snapshot, substationId } = useStaff();
  const { all } = useFeederViews();
  const { clock } = useStaffPrefs();
  if (user === null || nowMs === null) {
    return (
      <p role="status" className="t-small text-muted">
        Loading...
      </p>
    );
  }
  const mine = all.filter((v) => user.feederIds.includes(v.feeder.id));
  const permits = ops.permits.filter((p) => p.requestedBy.id === user.id);
  const active = permits.filter((p) => p.status === "REQUESTED" || p.status === "APPROVED" || p.status === "WORK_DONE").slice().reverse();
  const dayStart = dayStartOf(nowMs);
  const rows: ChartRow[] = user.feederIds.map((id) => {
    const segments = feederDaySegments(snapshot, ops, id, dayStart, nowMs);
    return { key: id, label: snapshot.state.feeders[id]?.name.en ?? id, dayStartMs: dayStart, segments, summary: segmentSummary(segments, fmt) };
  });
  const substationName = getSubstation(substationId)?.name.en ?? substationId;

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_1fr] lg:items-start">
      <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-1">
        <PageHeading eyebrow="LINEMAN" title={`Hello, ${user.name.split(" ")[0]}`} subtitle={`${substationName}. Your feeders, faults and permits.`} />
        <ul className="grid min-w-0 gap-4 sm:grid-cols-2">
          {mine.map((v) => (
            <li key={v.feeder.id} className="flex min-w-0 flex-col gap-1 rounded-xl border border-line bg-panel p-4 md:p-5">
              <div className="flex min-w-0 items-center gap-2">
                <span className="t-row min-w-0 flex-1 break-words text-ink">{v.feeder.name.en}</span>
                <Pill>{isLivePhase(v.phase) ? (v.phase.startsWith("FAULT") ? "Fault" : "On") : "Off"}</Pill>
              </div>
              <span className="t-small break-words tabular-nums text-muted">{phaseText(v, fmt)}</span>
            </li>
          ))}
        </ul>
        {rows.length > 0 && (
          <Section title="Today" hint="Your feeders, every hour of today.">
            <SupplyChart rows={rows} nowMs={nowMs} caption="Today's power for your feeders" nowText={`Now ${fmt.time(nowMs)}`} clock={clock} />
            <ChartLegend labels={KIND_LABELS} />
          </Section>
        )}
      </div>

      <aside className="lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:rounded-xl">
        <Section title="Report a fault" hint="Goes to the operator, who tells farmers. You can report a fault before the feeder's turn.">
          <LogFaultForm nowMs={nowMs} mode="report" allowedFeeders={user.feederIds} />
        </Section>
      </aside>

      <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-2">
        <Section title="Your permits" hint="Ask for a permit before work near the lines.">
          {active.length === 0 ? (
            <p className="t-small text-muted">No open permits.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {active.map((p) => (
                <li key={p.id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                  <span className="t-row min-w-0 flex-1 basis-48 break-words text-ink">{p.lane}</span>
                  <span className="t-small tabular-nums text-muted">
                    {fmt.time(p.startMs)}&ndash;{fmt.time(p.endMs)}
                  </span>
                  <Pill tone="muted">{permitStatusWord(p, nowMs)}</Pill>
                </li>
              ))}
            </ul>
          )}
          <Link href="/lineman/permits" className="t-control flex min-h-12 w-full items-center justify-center rounded-lg bg-ink p-3 text-on-ink hover:opacity-90 sm:w-fit">
            Ask for a permit or confirm finished work
          </Link>
        </Section>
      </div>
    </div>
  );
}
