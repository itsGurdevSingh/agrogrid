"use client";

import { useSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { useFormatTime } from "@/hooks/useFormatTime";
import { formatDateTime } from "@/lib/format-time";
import { WALL_CLOCK_OFFSET_MS } from "@/lib/schedule-engine";
import type { OperatorLogEntry } from "@/lib/types";

// Operator screens are English only (Req 15.10), so strings live here, not in the Translation_Layer.

const ACTION_LABELS: Record<string, string> = {
  POWER_ON: "Power on",
  POWER_OFF: "Power off",
  POWER_ON_OVERLOAD_OVERRIDE: "Power on (overload override)",
  FAULT_LOGGED: "Fault logged",
  FAULT_RESOLVED: "Fault resolved",
  FAULT_UPGRADED_TO_KNOWN: "Fault upgraded to Known",
  ROTATE_SHIFT: "Rotate shift",
  SET_CLOCK: "Demo clock changed",
};

function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

/** Operator action log, newest first (Req 11.8). */
export function ActionLog() {
  const substationId = useSubstationId();
  const { state } = useSubstation(substationId);
  const { timeFormat } = useFormatTime();
  // Operator text is English-only, so the language is forced to 'en'; the time format follows the preference.
  const formatTimestamp = (ms: number): string =>
    Number.isFinite(ms) ? formatDateTime(ms, timeFormat, "en", WALL_CLOCK_OFFSET_MS / 60_000) : "--";
  const entries: OperatorLogEntry[] = [...state.operatorLog].reverse();

  return (
    <section aria-labelledby="action-log-heading" className="rounded-lg border border-border p-4">
      <h2 id="action-log-heading" className="mb-3 text-xl font-bold">
        Action log
      </h2>
      {entries.length === 0 ? (
        <p className="text-muted">No operator actions recorded yet.</p>
      ) : (
        <div className="max-h-96 overflow-auto">
          <table className="w-full text-left text-base">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-2 pr-3">Time</th>
                <th scope="col" className="py-2 pr-3">Feeder</th>
                <th scope="col" className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e, i) => (
                <tr
                  key={`${e.atMs}-${e.feederId}-${e.action}-${i}`}
                  className={`border-b border-border ${e.overload ? "bg-surface-2" : ""}`}
                >
                  <td className="py-2 pr-3 whitespace-nowrap tabular-nums">{formatTimestamp(e.atMs)}</td>
                  <td className="py-2 pr-3">{e.feederId}</td>
                  <td className="py-2">
                    {actionLabel(e.action)}
                    {e.overload ? (
                      <span className="ml-2 rounded bg-primary px-2 py-0.5 text-sm font-bold text-on-primary">
                        OVERLOAD OVERRIDE
                      </span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
