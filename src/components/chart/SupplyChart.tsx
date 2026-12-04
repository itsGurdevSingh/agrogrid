"use client";

import type { ChartSegment, SegmentKind } from "@/lib/day-chart";
import { SEGMENT_ORDER } from "@/lib/day-chart";
import { MS_PER_DAY } from "@/lib/schedule-engine";

export const SEGMENT_CLASS: Record<SegmentKind, string> = {
  SUPPLY: "chart-supply",
  EXTRA: "chart-extra",
  CUT: "chart-cut",
  PERMIT: "chart-permit",
  FAULT: "chart-fault",
};

export interface ChartRow {
  key: string;
  label: string;
  /** Second line under the label (for example "Today"). */
  sublabel?: string;
  /** Start of the 24-hour day this row shows (epoch ms). */
  dayStartMs: number;
  segments: ChartSegment[];
  /** Text version of the row for screen readers. */
  summary: string;
  onSelect?: () => void;
}

const HOURS = Array.from({ length: 24 }, (_, h) => h);

function hourText(h: number, clock: "12h" | "24h"): string {
  if (clock === "24h") return String(h).padStart(2, "0");
  if (h === 0) return "12a";
  if (h === 12) return "12p";
  return String(h % 12);
}

/** The 24-hour grid: one row per day (or feeder), time on the x-axis, one pattern per kind. */
export function SupplyChart({
  rows,
  nowMs,
  caption,
  nowText,
  clock = "24h",
}: {
  rows: ChartRow[];
  nowMs: number | null;
  caption: string;
  /** Tag on the axis at the current time, for example "Now 08:17". */
  nowText?: string;
  clock?: "12h" | "24h";
}) {
  // Position of now within any day (all rows share the same 24-hour axis).
  const nowFrac = nowMs === null ? null : (((nowMs % MS_PER_DAY) + MS_PER_DAY) % MS_PER_DAY) / MS_PER_DAY;
  const showNowTag = nowText !== undefined && nowFrac !== null && rows.some((r) => nowMs !== null && nowMs >= r.dayStartMs && nowMs < r.dayStartMs + MS_PER_DAY);
  return (
    <div role="group" aria-label={caption} className="flex min-w-0 flex-col gap-2 rounded-xl border border-line bg-panel p-3.5">
      <div className="flex items-end gap-2" aria-hidden="true">
        <div className="w-[76px] shrink-0 md:w-[120px]" />
        <div className={`relative min-w-0 flex-1 ${showNowTag ? "h-10" : "h-4"}`}>
          {/* One label per hour, at the start of the hour; on phones every third hour. */}
          {HOURS.map((h) => (
            <span
              key={h}
              style={{ left: `${(h / 24) * 100}%` }}
              className={`absolute bottom-0 text-[11px] leading-4 tabular-nums text-muted ${h % 3 === 0 ? "" : "hidden md:inline"}`}
            >
              {hourText(h, clock)}
            </span>
          ))}
          {showNowTag && nowFrac !== null && (
            <span
              style={{ left: `${nowFrac * 100}%` }}
              className="t-label absolute top-0 z-20 -translate-x-1/2 rounded-md bg-ink px-2 py-0.5 whitespace-nowrap tabular-nums text-on-ink"
            >
              {nowText}
            </span>
          )}
        </div>
      </div>
      {rows.map((row) => {
        const inDay = nowMs !== null && nowMs >= row.dayStartMs && nowMs < row.dayStartMs + MS_PER_DAY;
        const body = (
          <>
            <span className="flex w-[76px] shrink-0 flex-col text-left md:w-[120px]">
              <span className="t-control break-words text-ink">{row.label}</span>
              {row.sublabel !== undefined && <span className="t-label text-muted">{row.sublabel}</span>}
            </span>
            <span className="hour-grid relative block h-8 min-w-0 flex-1 overflow-hidden rounded-md bg-soft" aria-hidden="true">
              {[6, 12, 18].map((h) => (
                <span key={h} style={{ left: `${(h / 24) * 100}%` }} className="absolute inset-y-0 w-px bg-muted opacity-40" />
              ))}
              {SEGMENT_ORDER.flatMap((kind) => row.segments.filter((s) => s.kind === kind)).map((s, i) => (
                <span
                  key={`${s.kind}${s.startMs}${i}`}
                  style={{
                    left: `${((s.startMs - row.dayStartMs) / MS_PER_DAY) * 100}%`,
                    width: `${((s.endMs - s.startMs) / MS_PER_DAY) * 100}%`,
                  }}
                  className={`absolute inset-y-0 ${SEGMENT_CLASS[s.kind]} ${s.open ? "border-r-2 border-dashed border-page" : ""}`}
                />
              ))}
              {inDay && nowMs !== null && (
                <span
                  style={{ left: `${((nowMs - row.dayStartMs) / MS_PER_DAY) * 100}%` }}
                  className="absolute inset-y-0 z-10 w-[3px] -translate-x-1/2 border-x border-page bg-ink"
                />
              )}
            </span>
          </>
        );
        const cls = "flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg";
        return row.onSelect === undefined ? (
          <div key={row.key} role="img" aria-label={`${row.label}. ${row.summary}`} className={cls}>
            {body}
          </div>
        ) : (
          <button key={row.key} type="button" onClick={row.onSelect} aria-label={`${row.label}. ${row.summary}`} className={cls}>
            {body}
          </button>
        );
      })}
    </div>
  );
}

/** Legend: swatch plus the written label, so color is never the only signal. */
export function ChartLegend({ labels }: { labels: Record<SegmentKind, string> }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2" aria-label="Legend">
      {SEGMENT_ORDER.map((kind) => (
        <li key={kind} className="flex items-center gap-2">
          <span aria-hidden="true" className={`h-4 w-6 shrink-0 rounded-sm border border-line ${SEGMENT_CLASS[kind]}`} />
          <span className="t-small text-ink">{labels[kind]}</span>
        </li>
      ))}
    </ul>
  );
}
