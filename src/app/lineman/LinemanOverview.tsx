"use client";

import Link from "next/link";
import { phaseText } from "@/components/staff/chart-data";
import { Section } from "@/components/staff/forms";
import { useStaff } from "@/components/staff/useStaff";
import { LogFaultForm } from "@/components/staff/LogFaultForm";
import { PageHeading } from "@/components/ui/Layout";
import { useFeederViews } from "@/hooks/useFeederViews";

/** Lineman home: the feeders they look after, a fault report and a link to permits. */
export function LinemanOverview() {
  const { user, ops, nowMs, fmt } = useStaff();
  const { all } = useFeederViews();
  if (user === null || nowMs === null) {
    return (
      <p role="status" className="t-small text-muted">
        Loading...
      </p>
    );
  }
  const mine = all.filter((v) => user.feederIds.includes(v.feeder.id));
  const permits = ops.permits.filter((p) => p.requestedBy.id === user.id);
  const waiting = permits.filter((p) => p.status === "REQUESTED").length;
  const active = permits.filter((p) => p.status === "APPROVED").length;

  return (
    <>
      <PageHeading eyebrow="LINEMAN" title={`Hello, ${user.name.split(" ")[0]}`} subtitle="Your feeders, faults and permits. Every action is recorded under your name." />
      <Section title="Your feeders">
        <ul className="flex flex-col divide-y divide-line">
          {mine.map((v) => (
            <li key={v.feeder.id} className="flex min-w-0 flex-col gap-[3px] py-3">
              <span className="t-row break-words text-ink">{v.feeder.name.en}</span>
              <span className="t-small break-words text-muted">{phaseText(v, fmt)}</span>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Permits" hint={`${waiting} waiting for approval. ${active} approved and not yet confirmed finished.`}>
        <Link href="/lineman/permits" className="t-control flex min-h-12 w-full items-center justify-center rounded-lg bg-ink p-3 text-on-ink md:w-fit">
          Request or confirm a permit
        </Link>
      </Section>
      <Section title="Report a fault" hint="Tell the operator about a fault on your feeders, even before their turn. The operator adds it for farmers.">
        <LogFaultForm nowMs={nowMs} mode="report" allowedFeeders={user.feederIds} />
      </Section>
    </>
  );
}
