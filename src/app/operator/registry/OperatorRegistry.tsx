"use client";

import { useState } from "react";
import { Section, SelectField } from "@/components/staff/forms";
import { feederLabel, useStaff } from "@/components/staff/useStaff";
import { PageHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { filterAudit } from "@/lib/registry";

/** Registry: who did what and when. Entries can never be edited or removed. */
export function OperatorRegistry() {
  const { snapshot, ops, fmt } = useStaff();
  const [actorId, setActorId] = useState("");
  const [feederId, setFeederId] = useState("");
  const entries = filterAudit(ops.audit, {
    ...(actorId === "" ? {} : { actorId }),
    ...(feederId === "" ? {} : { feederId }),
  });
  const ids = Object.keys(snapshot.state.feeders);

  return (
    <>
      <PageHeading eyebrow="OPERATOR" title="Registry" subtitle="Every action by an operator or a lineman, under their name. Entries cannot be changed." />
      <div className="grid gap-4 md:grid-cols-2">
        <SelectField
          label="Person"
          value={actorId}
          onChange={setActorId}
          options={[{ value: "", label: "Everyone" }, ...ops.users.map((u) => ({ value: u.id, label: u.name }))]}
        />
        <SelectField
          label="Feeder"
          value={feederId}
          onChange={setFeederId}
          options={[{ value: "", label: "All feeders" }, ...ids.map((id) => ({ value: id, label: feederLabel(snapshot, id) }))]}
        />
      </div>
      <Section title="Publish history" hint="Each time the draft was published: what changed and what it did to the balances.">
        {ops.publishes.length === 0 ? (
          <p className="t-small text-muted">Nothing published yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {ops.publishes.slice().reverse().map((p) => (
              <li key={p.id} className="flex min-w-0 flex-col gap-1.5 py-3">
                <p className="t-row break-words text-ink">
                  {fmt.dateTime(p.atMs)} by {p.byName}
                </p>
                {p.note !== "" && <p className="t-small break-words text-muted">Note: {p.note}</p>}
                <ul className="flex list-disc flex-col gap-0.5 pl-5">
                  {p.lines.map((l, i) => (
                    <li key={i} className="t-small break-words text-ink">
                      {l}
                    </li>
                  ))}
                </ul>
                {p.balance.length > 0 && (
                  <p className="t-small break-words tabular-nums text-muted">
                    Balance: {p.balance.map((b) => `${feederLabel(snapshot, b.feederId)} ${b.minutes > 0 ? "+" : ""}${b.minutes} min`).join(", ")}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title={`${entries.length} ${entries.length === 1 ? "entry" : "entries"}`}>
        {entries.length === 0 ? (
          <p className="t-small text-muted">Nothing recorded yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {entries.map((e) => (
              <li key={e.id} className="flex min-w-0 flex-col gap-1.5 py-3">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="t-row break-words text-ink">{e.actorName}</span>
                  <Pill tone="muted">{e.actorRole === "OPERATOR" ? "Operator" : "Lineman"}</Pill>
                  <span className="t-small tabular-nums text-muted">{fmt.dateTime(e.atMs)}</span>
                </div>
                <p className="t-small break-words text-ink">{e.summary}</p>
                {e.reason !== undefined && <p className="t-small break-words text-muted">Reason: {e.reason}</p>}
                {e.attachment !== undefined && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={e.attachment} alt="Attached application" className="max-h-40 w-fit max-w-full rounded-lg border border-line" />
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
