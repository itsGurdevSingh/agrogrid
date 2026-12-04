"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { SEGMENT_CLASS } from "@/components/chart/SupplyChart";
import { faultSpan } from "@/lib/day-chart";
import { applyOp, type DraftOp } from "@/lib/draft";
import { normalizeSpans, subtractSpans, type TimeSpan } from "@/lib/intervals";
import { permitCuts } from "@/lib/permits";
import { MS_PER_DAY } from "@/lib/schedule-engine";
import { effectiveSupplySpans } from "@/lib/supply-plan";
import { useStaffPrefs } from "@/store/staffPrefsStore";
import { useDraftView } from "./useDraftView";

export type Tool = "select" | "add" | "fault" | "permit" | "cut";

export interface Selection {
  feederId: string;
  span: TimeSpan;
}

const MINUTE = 60_000;
const MIN_MS = 5 * MINUTE;
const LABEL_W = "w-[128px]";

/** Three letters of the feeder's name, written on its blocks. */
export function shortName(name: string): string {
  return (name.split(/\s+/)[0] ?? name).slice(0, 3).toUpperCase();
}

function hourLabel(h: number, clock: "12h" | "24h"): string {
  if (clock === "24h") return String(h % 24).padStart(2, "0");
  const x = h % 24;
  if (x === 0) return "12a";
  if (x === 12) return "12p";
  return String(x % 12);
}

const sameSpan = (a: TimeSpan, b: TimeSpan): boolean => a.startMs === b.startMs && a.endMs === b.endMs;

type Drag =
  | { kind: "move" | "start" | "end"; feederId: string; orig: TimeSpan; startX: number; pxPerDay: number; deltaMs: number; shift: boolean }
  | { kind: "create"; tool: Tool; feederId: string; dayStartMs: number; pxLeft: number; pxPerDay: number; anchorMs: number; nowAtMs: number; shift: boolean };

function snapTo(ms: number, shift: boolean): number {
  const step = (shift ? 5 : 30) * MINUTE;
  return Math.round(ms / step) * step;
}

/** The operation a drag would add, or null when nothing changed. */
function dragOp(drag: Drag): (Omit<Extract<DraftOp, { kind: "RESHAPE" }>, "id">) | null {
  if (drag.kind === "create") {
    if (drag.tool !== "add") return null;
    const a = drag.anchorMs;
    const b = drag.nowAtMs;
    const span = { startMs: Math.min(a, b), endMs: Math.max(a, b) };
    return span.endMs - span.startMs < MIN_MS ? null : { kind: "RESHAPE", feederId: drag.feederId, next: span, direction: "BOTH" };
  }
  const { orig, deltaMs } = drag;
  if (deltaMs === 0) return null;
  let next: TimeSpan;
  if (drag.kind === "move") next = { startMs: orig.startMs + deltaMs, endMs: orig.endMs + deltaMs };
  else if (drag.kind === "start") next = { startMs: Math.min(orig.startMs + deltaMs, orig.endMs - MIN_MS), endMs: orig.endMs };
  else next = { startMs: orig.startMs, endMs: Math.max(orig.endMs + deltaMs, orig.startMs + MIN_MS) };
  if (sameSpan(next, orig)) return null;
  const direction = drag.kind === "start" ? "LEFT" : drag.kind === "end" ? "RIGHT" : deltaMs > 0 ? "RIGHT" : "LEFT";
  return { kind: "RESHAPE", feederId: drag.feederId, old: orig, next, direction };
}

/**
 * The schedule grid: every feeder on a 24-hour axis, for one day or a week. Blocks have one fill per
 * feeder with its short name on them. Drag a block to move it, drag an edge to resize it (30-minute
 * steps, 5 with Shift). Capacity trimming shows live while dragging.
 */
export function ScheduleGrid({
  mode,
  firstDayMs,
  tool,
  selection,
  onSelect,
  onRange,
}: {
  mode: "day" | "week";
  firstDayMs: number;
  tool: Tool;
  selection: Selection | null;
  onSelect: (s: Selection | null) => void;
  onRange: (tool: Tool, feederId: string, span: TimeSpan) => void;
}) {
  const { view, nowMs, snapshot, fmt, add } = useDraftView();
  const prefs = useStaffPrefs();
  const [drag, setDrag] = useState<Drag | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const feederIds = useMemo(() => Object.keys(snapshot.state.feeders), [snapshot.state.feeders]);
  const days = mode === "day" ? [firstDayMs] : Array.from({ length: 7 }, (_, i) => firstDayMs + i * MS_PER_DAY);

  const preview = useMemo(() => {
    if (view === null || drag === null) return null;
    const op = dragOp(drag);
    if (op === null) return null;
    const r = applyOp(view.world, { id: "PREVIEW", ...op }, view.ctx);
    return { op, world: r.error === undefined ? r.world : view.world, error: r.error };
  }, [view, drag]);

  const world = preview?.world ?? view?.world;

  // Bring "now" into view when the grid is zoomed.
  useEffect(() => {
    const el = scrollRef.current;
    if (el === null || nowMs === null || prefs.zoom === 1) return;
    const inView = nowMs >= firstDayMs && nowMs < firstDayMs + (mode === "day" ? 1 : 7) * MS_PER_DAY;
    if (!inView) return;
    const frac = ((nowMs - Math.floor(nowMs / MS_PER_DAY) * MS_PER_DAY) / MS_PER_DAY);
    el.scrollLeft = Math.max(0, frac * el.scrollWidth - el.clientWidth / 2);
    // Only when the zoom or the shown days change, not on every clock tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs.zoom, mode, firstDayMs]);

  // Escape cancels a drag.
  useEffect(() => {
    if (drag === null) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setDrag(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drag]);

  if (view === null || world === undefined || nowMs === null) {
    return (
      <p role="status" className="t-small text-muted">
        Loading...
      </p>
    );
  }

  const nameOf = (id: string): string => snapshot.state.feeders[id]?.name.en ?? id;
  const cuts = [...world.plannedCuts, ...permitCuts(world.permits, nowMs)];
  const rowH = mode === "day" ? "h-14" : "h-8";

  const finish = (): void => {
    if (drag === null) return;
    if (drag.kind === "create") {
      const a = Math.min(drag.anchorMs, drag.nowAtMs);
      const b = Math.max(drag.anchorMs, drag.nowAtMs);
      if (b - a >= MIN_MS) {
        if (drag.tool === "add") {
          const op = dragOp(drag);
          if (op !== null) add(op);
          onSelect({ feederId: drag.feederId, span: { startMs: a, endMs: b } });
        } else onRange(drag.tool, drag.feederId, { startMs: a, endMs: b });
      }
    } else {
      const op = dragOp(drag);
      if (op !== null && preview?.error === undefined) {
        add(op);
        if (op.next !== undefined) onSelect({ feederId: drag.feederId, span: op.next });
      }
    }
    setDrag(null);
  };

  const timeAt = (clientX: number, left: number, width: number, dayStartMs: number): number => dayStartMs + ((clientX - left) / width) * MS_PER_DAY;

  const trackDown = (e: PointerEvent<HTMLDivElement>, feederId: string, dayStartMs: number) => {
    if (tool === "select") {
      onSelect(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const at = snapTo(timeAt(e.clientX, rect.left, rect.width, dayStartMs), e.shiftKey);
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ kind: "create", tool, feederId, dayStartMs, pxLeft: rect.left, pxPerDay: rect.width, anchorMs: at, nowAtMs: at, shift: e.shiftKey });
  };

  const trackMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag === null) return;
    if (drag.kind === "create") {
      const at = snapTo(timeAt(e.clientX, drag.pxLeft, drag.pxPerDay, drag.dayStartMs), e.shiftKey);
      if (at !== drag.nowAtMs) setDrag({ ...drag, nowAtMs: at, shift: e.shiftKey });
    }
  };

  const blockDown = (e: PointerEvent<HTMLDivElement>, feederId: string, span: TimeSpan, dayStartMs: number) => {
    if (tool !== "select") return;
    e.stopPropagation();
    onSelect({ feederId, span });
    const rect = e.currentTarget.getBoundingClientRect();
    const track = e.currentTarget.parentElement?.getBoundingClientRect();
    if (track === undefined) return;
    const edge = 8;
    const startVisible = span.startMs >= dayStartMs;
    const endVisible = span.endMs <= dayStartMs + MS_PER_DAY;
    const kind: "move" | "start" | "end" =
      startVisible && e.clientX - rect.left < edge ? "start" : endVisible && rect.right - e.clientX < edge ? "end" : "move";
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ kind, feederId, orig: span, startX: e.clientX, pxPerDay: track.width, deltaMs: 0, shift: e.shiftKey });
  };

  const blockMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag === null || drag.kind === "create") return;
    const raw = ((e.clientX - drag.startX) / drag.pxPerDay) * MS_PER_DAY;
    const step = (e.shiftKey ? 5 : 30) * MINUTE;
    const deltaMs = Math.round(raw / step) * step;
    if (deltaMs !== drag.deltaMs || e.shiftKey !== drag.shift) setDrag({ ...drag, deltaMs, shift: e.shiftKey });
  };

  const blockKey = (e: KeyboardEvent<HTMLDivElement>, feederId: string, span: TimeSpan) => {
    const step = (e.shiftKey ? 5 : 30) * MINUTE;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const d = e.key === "ArrowRight" ? step : -step;
      const next = { startMs: span.startMs + d, endMs: span.endMs + d };
      add({ kind: "RESHAPE", feederId, old: span, next, direction: d > 0 ? "RIGHT" : "LEFT" });
      onSelect({ feederId, span: next });
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      add({ kind: "RESHAPE", feederId, old: span });
      onSelect(null);
    }
  };

  const tagFor = (span: TimeSpan): string => `${fmt.time(span.startMs)} to ${fmt.time(span.endMs)}, ${fmt.duration(Math.round((span.endMs - span.startMs) / MINUTE))}`;

  const row = (feederId: string, dayStartMs: number, idx: number) => {
    const dayEnd = dayStartMs + MS_PER_DAY;
    const spans = normalizeSpans(effectiveSupplySpans(feederId, view.ctx.rotation, world.edits, dayStartMs - MS_PER_DAY, dayEnd + MS_PER_DAY)).filter(
      (s) => s.endMs > dayStartMs && s.startMs < dayEnd,
    );
    const pub = effectiveSupplySpans(feederId, view.ctx.rotation, view.published.edits, dayStartMs - MS_PER_DAY, dayEnd + MS_PER_DAY);
    const ghosts = subtractSpans(pub, spans).filter((s) => s.endMs > dayStartMs && s.startMs < dayEnd);
    const pct = (ms: number): string => `${((Math.min(Math.max(ms, dayStartMs), dayEnd) - dayStartMs) / MS_PER_DAY) * 100}%`;
    const width = (s: TimeSpan): string => `${((Math.min(s.endMs, dayEnd) - Math.max(s.startMs, dayStartMs)) / MS_PER_DAY) * 100}%`;
    const events: Array<{ key: string; cls: string; span: TimeSpan; title: string }> = [
      ...world.faults.filter((f) => f.feederId === feederId).map((f, i) => {
        const s = faultSpan(f, nowMs);
        return { key: `f${i}`, cls: SEGMENT_CLASS.FAULT, span: s, title: `Fault ${tagFor(s)}` };
      }),
      ...cuts.filter((c) => c.feederId === feederId).map((c) => ({
        key: c.id,
        cls: c.kind === "PERMIT" ? SEGMENT_CLASS.PERMIT : SEGMENT_CLASS.CUT,
        span: { startMs: c.startMs, endMs: c.endMs },
        title: `${c.kind === "PERMIT" ? "Permit work" : "Scheduled cut"} ${tagFor(c)}`,
      })),
    ].filter((ev) => ev.span.endMs > dayStartMs && ev.span.startMs < dayEnd);
    const creating = drag !== null && drag.kind === "create" && drag.feederId === feederId && drag.dayStartMs === dayStartMs && drag.tool !== "add";
    const createSpan = creating && drag.kind === "create" ? { startMs: Math.min(drag.anchorMs, drag.nowAtMs), endMs: Math.max(drag.anchorMs, drag.nowAtMs) } : null;
    const rowDrag = drag !== null && drag.feederId === feederId;
    const dragged = rowDrag ? preview?.op.next : undefined;
    const showNow = nowMs >= dayStartMs && nowMs < dayEnd;

    return (
      <div key={`${feederId}-${dayStartMs}`} className="flex min-w-0 border-t border-line">
        <div className={`sticky left-0 z-20 flex ${LABEL_W} shrink-0 items-center gap-2 bg-panel px-2`}>
          <span aria-hidden="true" className={`h-3 w-3 shrink-0 rounded-sm feeder-fill-${idx % 4}`} />
          <span className="t-small min-w-0 truncate text-ink">{nameOf(feederId)}</span>
        </div>
        <div
          data-track
          className={`hour-grid relative min-w-0 flex-1 ${rowH} touch-none select-none ${tool === "select" ? "cursor-default" : "cursor-crosshair"}`}
          onPointerDown={(e) => trackDown(e, feederId, dayStartMs)}
          onPointerMove={trackMove}
          onPointerUp={finish}
          onPointerCancel={() => setDrag(null)}
        >
          {ghosts.map((g, i) => (
            <span key={`g${i}`} aria-hidden="true" style={{ left: pct(g.startMs), width: width(g) }} className="pointer-events-none absolute inset-y-1 rounded-md border border-dashed border-ink" />
          ))}
          {spans.map((s) => {
            const selected = selection !== null && selection.feederId === feederId && sameSpan(selection.span, s);
            const changed = !pub.some((p) => sameSpan(p, s));
            const isDragged = dragged !== undefined && sameSpan(dragged, s);
            return (
              <div
                key={`${s.startMs}-${s.endMs}`}
                role="button"
                tabIndex={0}
                aria-label={`${nameOf(feederId)}, ${tagFor(s)}. Arrow keys move it by 30 minutes, Shift for 5. Delete removes it.`}
                aria-pressed={selected}
                onPointerDown={(e) => blockDown(e, feederId, s, dayStartMs)}
                onPointerMove={blockMove}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  finish();
                }}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={(e) => blockKey(e, feederId, s)}
                style={{ left: pct(s.startMs), width: width(s), color: "var(--on-feeder)" }}
                className={`absolute inset-y-1 flex items-center justify-center overflow-hidden rounded-md feeder-fill-${idx % 4} ${
                  tool === "select" ? "cursor-grab" : "pointer-events-none"
                } ${selected ? "outline outline-2 outline-offset-1 outline-ink" : changed ? "outline outline-2 outline-dashed outline-offset-1 outline-ink" : ""} ${isDragged ? "cursor-grabbing" : ""}`}
              >
                <span className="t-label pointer-events-none">{shortName(nameOf(feederId))}</span>
                {tool === "select" && s.startMs >= dayStartMs && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-2 cursor-ew-resize" />}
                {tool === "select" && s.endMs <= dayEnd && <span aria-hidden="true" className="absolute inset-y-0 right-0 w-2 cursor-ew-resize" />}
              </div>
            );
          })}
          {events.map((ev) => (
            <span
              key={ev.key}
              title={ev.title}
              style={{ left: pct(ev.span.startMs), width: width(ev.span) }}
              className={`pointer-events-none absolute bottom-0 h-2.5 rounded-sm ${ev.cls}`}
            />
          ))}
          {createSpan !== null && (
            <span aria-hidden="true" style={{ left: pct(createSpan.startMs), width: width(createSpan) }} className="pointer-events-none absolute inset-y-0 border-2 border-ink bg-soft opacity-70" />
          )}
          {showNow && <span aria-hidden="true" style={{ left: pct(nowMs) }} className="pointer-events-none absolute inset-y-0 z-10 w-[3px] -translate-x-1/2 border-x border-page bg-ink" />}
          {(() => {
            const tagSpan = createSpan ?? dragged ?? (selection !== null && selection.feederId === feederId ? selection.span : null);
            const visible = tagSpan !== null && tagSpan.endMs > dayStartMs && tagSpan.startMs < dayEnd && (createSpan !== null || dragged !== undefined || selection?.feederId === feederId);
            if (!visible || tagSpan === null) return null;
            return (
              <span
                role="status"
                style={{ left: pct(Math.max(tagSpan.startMs, dayStartMs)) }}
                className="t-label pointer-events-none absolute -top-0.5 z-30 -translate-y-full whitespace-nowrap rounded-md bg-ink px-2 py-1 tabular-nums text-on-ink"
              >
                {tagFor(tagSpan)}
              </span>
            );
          })()}
        </div>
      </div>
    );
  };

  return (
    <div ref={scrollRef} className="overflow-x-auto rounded-xl border border-line bg-panel">
      <div style={{ width: prefs.zoom === 1 ? "100%" : `${prefs.zoom * 100}%` }} className="flex min-w-[720px] flex-col pt-2">
        {days.map((dayStartMs) => {
          const dayEnd = dayStartMs + MS_PER_DAY;
          const today = nowMs >= dayStartMs && nowMs < dayEnd;
          return (
            <div key={dayStartMs} role="group" aria-label={fmt.day(dayStartMs)} className="flex flex-col pb-2">
              <div className="flex min-w-0">
                <div className={`sticky left-0 z-20 flex ${LABEL_W} shrink-0 items-end bg-panel px-2 pb-0.5`}>
                  <span className="t-control text-ink">
                    {fmt.day(dayStartMs)}
                    {today && <span className="t-label ml-2 rounded-md bg-soft px-[7px] py-[3px]">Today</span>}
                  </span>
                </div>
                <div className="relative h-9 min-w-0 flex-1" aria-hidden="true">
                  {Array.from({ length: 24 }, (_, h) => (
                    <span key={h} style={{ left: `${(h / 24) * 100}%`, width: `${100 / 24}%` }} className="absolute bottom-0 text-[11px] leading-4 tabular-nums text-muted">
                      {hourLabel(h, prefs.clock)}
                    </span>
                  ))}
                  {today && (
                    <span style={{ left: `${((nowMs - dayStartMs) / MS_PER_DAY) * 100}%` }} className="t-label absolute top-0 z-30 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-0.5 tabular-nums text-on-ink">
                      Now {fmt.time(nowMs)}
                    </span>
                  )}
                </div>
              </div>
              {feederIds.map((id, i) => row(id, dayStartMs, i))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
