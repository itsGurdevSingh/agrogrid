"use client";

import { useState, type FormEvent } from "react";
import { ChartLegend, SupplyChart, type ChartRow } from "@/components/chart/SupplyChart";
import { KIND_LABELS, dayStartOf, feederDaySegments, segmentSummary } from "@/components/staff/chart-data";
import { DateTimeField, Message, SelectField, Section, TextField } from "@/components/staff/forms";
import { feederLabel, useStaff } from "@/components/staff/useStaff";
import { RotateShift } from "@/components/operator/RotateShift";
import { Button, Chip } from "@/components/ui/Button";
import { PageHeading } from "@/components/ui/Layout";
import { Pill } from "@/components/ui/Pill";
import { MS_PER_DAY } from "@/lib/schedule-engine";
import type { SupplyEditKind } from "@/lib/supply-plan";
import { opAddSupplyEdit, opCancelSupplyEdit } from "@/store/staffActions";

const HOUR = 3_600_000;

function EditForm({ nowMs }: { nowMs: number }) {
  const { user, substationId, snapshot } = useStaff();
  const feederIds = Object.keys(snapshot.state.feeders);
  const nextHour = Math.ceil(nowMs / HOUR) * HOUR;
  const [feederId, setFeederId] = useState(feederIds[0] ?? "");
  const [kind, setKind] = useState<SupplyEditKind>("ADD");
  const [startMs, setStartMs] = useState(nextHour);
  const [endMs, setEndMs] = useState(nextHour + 2 * HOUR);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (user === null) return;
    const r = opAddSupplyEdit(substationId, user, { feederId, kind, startMs, endMs, ...(note.trim() ? { note: note.trim() } : {}) }, nowMs);
    if (r.ok) {
      setError(null);
      setDone("Saved. Farmers see this now, and the balance was updated.");
      setNote("");
    } else {
      setDone(null);
      setError(r.error);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <SelectField label="Feeder" value={feederId} onChange={setFeederId} options={feederIds.map((id) => ({ value: id, label: feederLabel(snapshot, id) }))} />
        <SelectField
          label="Change"
          value={kind}
          onChange={(v) => setKind(v === "REMOVE" ? "REMOVE" : "ADD")}
          options={[
            { value: "ADD", label: "Give extra supply" },
            { value: "REMOVE", label: "Remove supply" },
          ]}
        />
        <DateTimeField label="From" valueMs={startMs} onChange={setStartMs} />
        <DateTimeField label="To" valueMs={endMs} onChange={setEndMs} />
      </div>
      <TextField label="Note (optional)" value={note} onChange={setNote} placeholder="For example: pole repair on the canal road" />
      <Message error={error} done={done} />
      <Button type="submit" className="w-full md:w-fit">
        Save change
      </Button>
    </form>
  );
}

/** Operator schedule: the 24-hour grid for a day (all feeders) or a week (one feeder), with edits. */
export function OperatorSchedule() {
  const { user, substationId, snapshot, ops, nowMs, fmt } = useStaff();
  const feederIds = Object.keys(snapshot.state.feeders);
  const [mode, setMode] = useState<"day" | "week">("day");
  const [offset, setOffset] = useState(0);
  const [weekFeeder, setWeekFeeder] = useState(feederIds[0] ?? "");
  const [cancelError, setCancelError] = useState<string | null>(null);

  if (nowMs === null) {
    return (
      <p role="status" className="t-small text-muted">
        Loading...
      </p>
    );
  }

  const today = dayStartOf(nowMs);
  const shown = today + offset * MS_PER_DAY;
  const rows: ChartRow[] =
    mode === "day"
      ? feederIds.map((id) => {
          const segments = feederDaySegments(snapshot, ops, id, shown, nowMs);
          return { key: id, label: feederLabel(snapshot, id), dayStartMs: shown, segments, summary: segmentSummary(segments, fmt) };
        })
      : Array.from({ length: 7 }, (_, i) => {
          const dayStartMs = shown + i * MS_PER_DAY;
          const segments = feederDaySegments(snapshot, ops, weekFeeder, dayStartMs, nowMs);
          return {
            key: String(dayStartMs),
            label: fmt.day(dayStartMs),
            ...(dayStartMs === today ? { sublabel: "Today" } : {}),
            dayStartMs,
            segments,
            summary: segmentSummary(segments, fmt),
          };
        });

  const rangeEnd = mode === "day" ? shown + MS_PER_DAY : shown + 7 * MS_PER_DAY;
  const edits = ops.edits
    .filter((e) => e.startMs < rangeEnd && e.endMs > shown && (mode === "day" || e.feederId === weekFeeder))
    .slice()
    .reverse();
  const step = mode === "day" ? 1 : 7;

  return (
    <>
      <PageHeading eyebrow="OPERATOR" title="Schedule" subtitle="Rotation blocks are the default. Add or remove supply for any feeder at any hour. Farmers see your changes at once." />

      <div className="flex flex-wrap items-center gap-2">
        <Chip active={mode === "day"} onClick={() => setMode("day")}>
          Day, all feeders
        </Chip>
        <Chip active={mode === "week"} onClick={() => setMode("week")}>
          Week, one feeder
        </Chip>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" className="!min-h-11 !px-3 !py-2" onClick={() => setOffset((o) => o - step)}>
          Earlier
        </Button>
        <Button variant="outline" className="!min-h-11 !px-3 !py-2" onClick={() => setOffset(0)} disabled={offset === 0}>
          Today
        </Button>
        <Button variant="outline" className="!min-h-11 !px-3 !py-2" onClick={() => setOffset((o) => o + step)}>
          Later
        </Button>
        <p className="t-control tabular-nums text-ink">
          {mode === "day" ? fmt.day(shown) : `${fmt.day(shown)} to ${fmt.day(shown + 6 * MS_PER_DAY)}`}
        </p>
      </div>
      {mode === "week" && (
        <SelectField label="Feeder" value={weekFeeder} onChange={setWeekFeeder} options={feederIds.map((id) => ({ value: id, label: feederLabel(snapshot, id) }))} />
      )}

      <SupplyChart rows={rows} nowMs={nowMs} caption={mode === "day" ? `Power supply on ${fmt.day(shown)}` : `Power supply for ${feederLabel(snapshot, weekFeeder)}`} />
      <ChartLegend labels={KIND_LABELS} />

      <Section title="Change supply" hint="Giving extra supply lowers that feeder's balance. Removing supply raises it. You decide if and when to compensate (see Balance).">
        <EditForm nowMs={nowMs} />
      </Section>

      <Section title="Changes in this view">
        {edits.length === 0 ? (
          <p className="t-small text-muted">No changes made for this period.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {edits.map((e) => (
              <li key={e.id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 py-3">
                <div className="flex min-w-0 flex-1 basis-56 flex-col gap-[3px]">
                  <span className="t-row break-words text-ink">
                    {e.kind === "ADD" ? "Extra supply" : "Supply removed"}: {feederLabel(snapshot, e.feederId)}
                  </span>
                  <span className="t-small break-words tabular-nums text-muted">
                    {fmt.dateTime(e.startMs)} to {fmt.dateTime(e.endMs)}. By {e.byName}.{e.note ? ` ${e.note}` : ""}
                  </span>
                </div>
                {e.startMs > nowMs ? (
                  <Button
                    variant="outline"
                    className="!min-h-11 !px-3 !py-2"
                    onClick={() => {
                      if (user === null) return;
                      const r = opCancelSupplyEdit(substationId, user, e.id, nowMs);
                      setCancelError(r.ok ? null : r.error);
                    }}
                  >
                    Cancel
                  </Button>
                ) : (
                  <Pill tone="muted">{e.endMs <= nowMs ? "Done" : "Running"}</Pill>
                )}
              </li>
            ))}
          </ul>
        )}
        <Message error={cancelError} />
      </Section>

      <Section title="Rotation" hint="The default blocks (A 06:00-14:00, B 14:00-22:00, C 22:00-06:00) rotate between feeders.">
        <RotateShift />
      </Section>
    </>
  );
}
