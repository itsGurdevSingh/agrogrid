"use client";

import { useEffect, useState } from "react";
import { RotationPanel } from "@/components/staff/DemoPanels";
import { dayStartOf } from "@/components/staff/chart-data";
import { CreateRangeSheet } from "@/components/staff/CreateRangeSheet";
import { DraftList } from "@/components/staff/DraftList";
import { Message, SegmentedField } from "@/components/staff/forms";
import { ScheduleGrid, shortName, type Selection, type Tool } from "@/components/staff/ScheduleGrid";
import { feederLabel } from "@/components/staff/useStaff";
import { useDraftView } from "@/components/staff/useDraftView";
import { Button, Chip } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons/mono";
import { PageHeading } from "@/components/ui/Layout";
import { SEGMENT_CLASS } from "@/components/chart/SupplyChart";
import { balanceOf } from "@/lib/balance";
import type { TimeSpan } from "@/lib/intervals";
import { MS_PER_DAY } from "@/lib/schedule-engine";
import { opSetCapacity } from "@/store/staffActions";
import { notify } from "@/store/feedbackStore";
import { setStaffPrefs, useStaffPrefs } from "@/store/staffPrefsStore";

const MINUTE = 60_000;

const TOOLS: ReadonlyArray<{ tool: Tool; label: string; key: string; hint: string }> = [
  { tool: "select", label: "Select", key: "V", hint: "Click a block. Drag it to move it, drag its edge to resize it." },
  { tool: "add", label: "Add supply", key: "A", hint: "Drag on a feeder's row to give it a window of power." },
  { tool: "fault", label: "Fault", key: "F", hint: "Drag over the time the fault covers." },
  { tool: "permit", label: "Permit", key: "P", hint: "Drag over the time of the work." },
  { tool: "cut", label: "Scheduled cut", key: "C", hint: "Drag over the time of the announced cut." },
];

type Tab = "selection" | "draft" | "balance" | "settings";

function Inspector({ selection, onSelect, onRange }: { selection: Selection | null; onSelect: (s: Selection | null) => void; onRange: (tool: Tool, feederId: string, span: TimeSpan) => void }) {
  const { user, substationId, snapshot, ops, nowMs, fmt, view, add } = useDraftView();
  const prefs = useStaffPrefs();
  const [tab, setTab] = useState<Tab>("selection");
  const [fine, setFine] = useState(false);
  const [capMsg, setCapMsg] = useState<string | null>(null);
  const feederIds = Object.keys(snapshot.state.feeders);
  const step = (fine ? 5 : 30) * MINUTE;

  const nudge = (patch: { start?: number; end?: number }) => {
    if (selection === null) return;
    const old = selection.span;
    const next = { startMs: old.startMs + (patch.start ?? 0), endMs: old.endMs + (patch.end ?? 0) };
    if (next.endMs - next.startMs < 5 * MINUTE) return;
    const direction = (patch.start ?? 0) < 0 ? "LEFT" : "RIGHT";
    add({ kind: "RESHAPE", feederId: selection.feederId, old, next, direction });
    onSelect({ feederId: selection.feederId, span: next });
  };

  const tabs: Array<[Tab, string]> = [
    ["selection", "Selection"],
    ["draft", `Draft (${view?.lines.length ?? 0})`],
    ["balance", "Balance"],
    ["settings", "Settings"],
  ];

  return (
    <aside aria-label="Inspector" className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-panel p-3.5">
      <div role="tablist" className="flex flex-wrap gap-1">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            type="button"
            onClick={() => setTab(id)}
            className={`t-control min-h-11 rounded-lg px-3 ${tab === id ? "bg-ink text-on-ink" : "bg-soft text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "selection" &&
        (selection === null ? (
          <p className="t-small text-muted">Nothing selected. Click a block on the grid to see its times and nudge it, or pick a tool above.</p>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <p className="t-row text-ink">{feederLabel(snapshot, selection.feederId)}</p>
              <p className="t-small tabular-nums text-muted">
                {fmt.dateTime(selection.span.startMs)} to {fmt.dateTime(selection.span.endMs)}
              </p>
              <p className="t-small tabular-nums text-muted">{fmt.duration(Math.round((selection.span.endMs - selection.span.startMs) / MINUTE))}</p>
            </div>
            <label className="t-small flex min-h-11 items-center gap-2 text-ink">
              <input type="checkbox" checked={fine} onChange={(e) => setFine(e.target.checked)} className="h-5 w-5" />
              Fine steps (5 minutes, like Shift)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="!min-h-11 !px-2" onClick={() => nudge({ start: -step })}>
                Start earlier
              </Button>
              <Button variant="outline" className="!min-h-11 !px-2" onClick={() => nudge({ start: step })}>
                Start later
              </Button>
              <Button variant="outline" className="!min-h-11 !px-2" onClick={() => nudge({ end: -step })}>
                End earlier
              </Button>
              <Button variant="outline" className="!min-h-11 !px-2" onClick={() => nudge({ end: step })}>
                End later
              </Button>
              <Button variant="outline" className="!min-h-11 !px-2" onClick={() => nudge({ start: -step, end: -step })}>
                Move earlier
              </Button>
              <Button variant="outline" className="!min-h-11 !px-2" onClick={() => nudge({ start: step, end: step })}>
                Move later
              </Button>
            </div>
            <p className="t-label text-muted">Do something here</p>
            <div className="grid grid-cols-3 gap-2">
              <Button variant="outline" className="!min-h-11 !px-2" onClick={() => onRange("fault", selection.feederId, selection.span)}>
                Fault
              </Button>
              <Button variant="outline" className="!min-h-11 !px-2" onClick={() => onRange("permit", selection.feederId, selection.span)}>
                Permit
              </Button>
              <Button variant="outline" className="!min-h-11 !px-2" onClick={() => onRange("cut", selection.feederId, selection.span)}>
                Cut
              </Button>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                add({ kind: "RESHAPE", feederId: selection.feederId, old: selection.span });
                onSelect(null);
              }}
            >
              Remove this window
            </Button>
          </div>
        ))}

      {tab === "draft" && <DraftList />}

      {tab === "balance" &&
        (view === null || nowMs === null ? null : (
          <div className="flex flex-col gap-2">
            <p className="t-small text-muted">Minutes owed (+) or received extra (-). Draft shows what the balances will be after publishing.</p>
            <table className="w-full text-left">
              <thead>
                <tr className="t-label text-muted">
                  <th className="py-1 pr-2 font-normal">Feeder</th>
                  <th className="py-1 pr-2 text-right font-normal">Live</th>
                  <th className="py-1 pr-2 text-right font-normal">Draft</th>
                </tr>
              </thead>
              <tbody>
                {feederIds.map((id) => (
                  <tr key={id} className="border-t border-line">
                    <td className="t-small py-2 pr-2 text-ink">{shortName(feederLabel(snapshot, id))}</td>
                    <td className="t-small py-2 pr-2 text-right tabular-nums text-ink">{balanceOf(view.published.ledger, id, nowMs)}</td>
                    <td className="t-small py-2 pr-2 text-right font-semibold tabular-nums text-ink">{balanceOf(view.world.ledger, id, nowMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

      {tab === "settings" && (
        <div className="flex flex-col gap-4">
          <SegmentedField
            label="Capacity: feeders powered at once"
            value={String(ops.settings.capacity)}
            onChange={(v: string) => {
              if (user === null || nowMs === null) return;
              const r = opSetCapacity(substationId, user, Number(v), nowMs);
              setCapMsg(r.ok ? null : r.error);
              if (r.ok) notify("done", `Capacity set to ${v} feeder${v === "1" ? "" : "s"} at a time`);
            }}
            options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: `${n}` }))}
            hint="Applies at once, to the draft and to publishing. Change it when the season changes."
          />
          <Message error={capMsg} />
          <SegmentedField
            label="Clock"
            value={prefs.clock}
            onChange={(v: string) => setStaffPrefs({ clock: v === "12h" ? "12h" : "24h" })}
            options={[
              { value: "24h", label: "24 hour" },
              { value: "12h", label: "12 hour" },
            ]}
          />
          <SegmentedField
            label="Zoom"
            value={String(prefs.zoom)}
            onChange={(v: string) => setStaffPrefs({ zoom: v === "4" ? 4 : v === "2" ? 2 : 1 })}
            options={[
              { value: "1", label: "Whole day" },
              { value: "2", label: "2x" },
              { value: "4", label: "4x" },
            ]}
          />
        </div>
      )}
    </aside>
  );
}

/** Operator schedule: every feeder on a 24-hour grid, edited in a draft and published when checked. */
export function OperatorSchedule() {
  const { nowMs, fmt, view } = useDraftView();
  const [mode, setMode] = useState<"day" | "week">("day");
  const [offset, setOffset] = useState(0);
  const [tool, setTool] = useState<Tool>("select");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [range, setRange] = useState<{ tool: Tool; feederId: string; span: TimeSpan } | null>(null);
  const prefs = useStaffPrefs();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el !== null && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const found = TOOLS.find((t) => t.key.toLowerCase() === e.key.toLowerCase());
      if (found !== undefined) setTool(found.tool);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (nowMs === null) {
    return (
      <p role="status" className="t-small text-muted">
        Loading...
      </p>
    );
  }
  const today = dayStartOf(nowMs);
  const step = mode === "day" ? 1 : 7;
  const first = today + offset * MS_PER_DAY;
  const current = TOOLS.find((t) => t.tool === tool) ?? TOOLS[0];

  const legend: Array<[string, string]> = [
    ["Fault", SEGMENT_CLASS.FAULT],
    ["Permit work", SEGMENT_CLASS.PERMIT],
    ["Scheduled cut", SEGMENT_CLASS.CUT],
  ];

  return (
    <>
      <PageHeading eyebrow="OPERATOR" title="Schedule" />

      <div className="flex flex-wrap items-center gap-2">
        <div role="toolbar" aria-label="Tools" className="flex flex-wrap gap-1">
          {TOOLS.map((t) => (
            <Chip key={t.tool} active={tool === t.tool} onClick={() => setTool(t.tool)}>
              {t.label} <span className="t-label ml-2 opacity-70">{t.key}</span>
            </Chip>
          ))}
        </div>
        <span className="mx-1 hidden h-6 w-px bg-line md:block" aria-hidden="true" />
        <Chip active={mode === "day"} onClick={() => setMode("day")}>
          Day
        </Chip>
        <Chip active={mode === "week"} onClick={() => setMode("week")}>
          Week
        </Chip>
        <IconButton label={mode === "day" ? "Previous day" : "Previous week"} onClick={() => setOffset((o) => o - step)}>
          <ChevronLeftIcon />
        </IconButton>
        <Button variant="outline" className={`!min-h-11 !px-3 !py-2 ${offset === 0 ? "pointer-events-none opacity-40" : ""}`} aria-disabled={offset === 0} onClick={() => setOffset(0)}>
          Today
        </Button>
        <IconButton label={mode === "day" ? "Next day" : "Next week"} onClick={() => setOffset((o) => o + step)}>
          <ChevronRightIcon />
        </IconButton>
        <p className="t-control tabular-nums text-ink">{mode === "day" ? fmt.day(first) : `${fmt.day(first)} to ${fmt.day(first + 6 * MS_PER_DAY)}`}</p>
        <div className="ml-auto flex items-center gap-1">
          <Chip active={prefs.clock === "24h"} onClick={() => setStaffPrefs({ clock: "24h" })}>
            24 h
          </Chip>
          <Chip active={prefs.clock === "12h"} onClick={() => setStaffPrefs({ clock: "12h" })}>
            12 h
          </Chip>
        </div>
      </div>
      <p className="t-small text-muted">
        {current.hint} Blocks snap to 30 minutes, hold Shift for 5. Dashed outline: changed in the draft. Dotted box: removed by the draft.
        {view !== null && view.problems.length > 0 ? " The draft puts too many feeders on at once." : ""}
      </p>

      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
        <div className="flex min-w-0 flex-col gap-3">
          <ScheduleGrid mode={mode} firstDayMs={first} tool={tool} selection={selection} onSelect={setSelection} onRange={(t, feederId, span) => setRange({ tool: t, feederId, span })} />
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label="Legend">
            <li className="t-small text-ink">Blocks: one fill per feeder, short name on the block.</li>
            {legend.map(([label, cls]) => (
              <li key={label} className="flex items-center gap-2">
                <span aria-hidden="true" className={`h-2.5 w-6 shrink-0 rounded-sm ${cls}`} />
                <span className="t-small text-ink">{label} (strip under the block)</span>
              </li>
            ))}
          </ul>
        </div>
        <Inspector selection={selection} onSelect={setSelection} onRange={(t, feederId, span) => setRange({ tool: t, feederId, span })} />
      </div>

      {range !== null && <CreateRangeSheet key={`${range.tool}-${range.feederId}-${range.span.startMs}`} tool={range.tool} feederId={range.feederId} span={range.span} onClose={() => setRange(null)} />}

      <details className="rounded-xl border border-line bg-panel p-[18px]">
        <summary className="t-section min-h-11 cursor-pointer text-ink">Rotation of the default blocks</summary>
        <div className="mt-3 flex flex-col gap-2">
          <p className="t-small text-muted">The default blocks (A 06:00-14:00, B 14:00-22:00, C 22:00-06:00) rotate between feeders.</p>
          <RotationPanel />
        </div>
      </details>
    </>
  );
}
