"use client";

import Link from "next/link";
import { ChartLegend, SupplyChart, type ChartRow } from "@/components/chart/SupplyChart";
import { KIND_LABELS, balanceText, dayStartOf, feederDaySegments, phaseText, segmentSummary } from "@/components/staff/chart-data";
import { Section } from "@/components/staff/forms";
import { feederLabel, useStaff } from "@/components/staff/useStaff";
import { PageHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { useFeederViews } from "@/hooks/useFeederViews";
import { useStaffPrefs } from "@/store/staffPrefsStore";
import { balanceOf } from "@/lib/balance";
import { getSubstation } from "@/lib/seed";

/** One count that needs attention, as a compact row with a number badge. */
function Kpi({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-12 min-w-0 items-center gap-3 rounded-[10px] px-3 py-2 hover:bg-soft">
        <span className="t-small min-w-0 flex-1 break-words text-ink">{label}</span>
        <span
          className={`min-w-8 rounded-full px-2 text-center text-[15px] leading-7 font-semibold tabular-nums ${value > 0 ? "bg-ink text-on-ink" : "bg-soft text-muted"}`}
        >
          {value}
        </span>
      </Link>
    </li>
  );
}

/** Operator overview: what needs attention, every feeder now, and today's chart. */
export function OperatorOverview() {
  const { user, substationId, snapshot, ops, nowMs, fmt } = useStaff();
  const { all } = useFeederViews();
  const { clock } = useStaffPrefs();
  const substationName = getSubstation(substationId)?.name.en ?? substationId;
  const openFaults = snapshot.state.faults.filter((f) => !f.resolved).length;
  const requested = ops.permits.filter((p) => p.status === "REQUESTED").length;
  const running = ops.permits.filter((p) => p.status === "APPROVED" || p.status === "WORK_DONE").length;
  const waiting = ops.permits.filter((p) => p.status === "WORK_DONE").length;

  const dayStart = nowMs === null ? null : dayStartOf(nowMs);
  const rows: ChartRow[] =
    nowMs === null || dayStart === null
      ? []
      : Object.keys(snapshot.state.feeders).map((id) => {
          const segments = feederDaySegments(snapshot, ops, id, dayStart, nowMs);
          return { key: id, label: feederLabel(snapshot, id), dayStartMs: dayStart, segments, summary: segmentSummary(segments, fmt) };
        });

  return (
    <>
      <PageHeading
        eyebrow="OPERATOR"
        title={`Hello, ${user?.name.split(" ")[0] ?? ""}`}
        subtitle={`${substationName}. Farmers only see what you set here.`}
      />
      <div className="grid min-w-0 gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
        <aside className="flex min-w-0 flex-col gap-2 rounded-xl border border-line bg-panel p-2 lg:sticky lg:top-20">
          <p className="t-label px-3 pt-2 text-muted">NEEDS ATTENTION</p>
          <ul className="flex flex-col">
            <Kpi label="Open faults" value={openFaults} href="/operator/faults" />
            <Kpi label="Lineman reports" value={ops.faultReports.filter((r) => r.handledAtMs === undefined).length} href="/operator/faults" />
            <Kpi label="Permits to approve" value={requested} href="/operator/permits" />
            <Kpi label="Ready to revoke" value={waiting} href="/operator/permits" />
            <Kpi label="Permits in progress" value={running} href="/operator/permits" />
          </ul>
        </aside>
        <div className="flex min-w-0 flex-col gap-6">

      <Section title="Feeders now">
        {nowMs === null ? (
          <p role="status" className="t-small text-muted">
            Loading...
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {all.map((v) => {
              const balance = balanceOf(ops.ledger, v.feeder.id, nowMs);
              return (
                <li key={v.feeder.id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 py-3">
                  <div className="flex min-w-0 flex-1 basis-48 flex-col gap-[3px]">
                    <span className="t-row break-words text-ink">{v.feeder.name.en}</span>
                    <span className="t-small break-words text-muted">{phaseText(v, fmt)}</span>
                  </div>
                  <Pill tone="muted">{balanceText(balance)}</Pill>
                  <Link
                    href="/operator/schedule"
                    className="t-control flex min-h-11 items-center rounded-lg bg-soft px-3 text-ink hover:bg-line"
                    aria-label={`Open schedule for ${v.feeder.name.en}`}
                  >
                    Schedule
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title="Today" hint="Every hour of today. The black line is now.">
        <SupplyChart rows={rows} nowMs={nowMs} caption="Today's power supply for every feeder" nowText={nowMs === null ? undefined : `Now ${fmt.time(nowMs)}`} clock={clock} />
        <ChartLegend labels={KIND_LABELS} />
      </Section>
        </div>
      </div>
    </>
  );
}
