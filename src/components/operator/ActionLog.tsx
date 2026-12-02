"use client";

import { useSubstation } from "@/hooks/useSubstation";
import type { OperatorLogEntry } from "@/lib/types";

// Operator screens are English only (Req 15.10), so strings live here, not in the Translation_Layer.

const ACTION_LABELS: Record<string, string> = {
  POWER_ON: "Power on",
  POWER_OFF: "Power off",
  POWER_ON_OVERLOAD_OVERRIDE: "Power on (overload override)",
  FAULT_LOGGED: "Fault logged",
  FAULT_RESOLVED: "Fault resolved",
  ROTATE_SHIFT: "Rotate shift",
  SET_CLOCK: "Demo clock changed",
};

function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

/** UTC wall clock, the same convention as the schedule engine: YYYY-MM-DD HH:MM. */
function formatTimestamp(ms: number): string {
  if (!Number.isFinite(ms)) return "--";
  return new Date(ms).toISOString().slice(0, 16).replace("T", " ");
}

/** Operator action log, newest first (Req 11.8). */
export function ActionLog() {
  const { state } = useSubstation();
  const entries: OperatorLogEntry[] = [...state.operatorLog].reverse();

  return (
    <section aria-labelledby="action-log-heading" className="rounded-lg border border-zinc-600 p-4">
      <h2 id="action-log-heading" className="mb-3 text-xl font-bold">
        Action log
      </h2>
      {entries.length === 0 ? (
        <p className="text-zinc-300">No operator actions recorded yet.</p>
      ) : (
        <div className="max-h-96 overflow-auto">
          <table className="w-full text-left text-base">
            <thead>
              <tr className="border-b border-zinc-600">
                <th scope="col" className="py-2 pr-3">Time</th>
                <th scope="col" className="py-2 pr-3">Feeder</th>
                <th scope="col" className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e, i) => (
                <tr
                  key={`${e.atMs}-${e.feederId}-${e.action}-${i}`}
                  className={`border-b border-zinc-800 ${e.overload ? "bg-amber-950" : ""}`}
                >
                  <td className="py-2 pr-3 whitespace-nowrap">{formatTimestamp(e.atMs)}</td>
                  <td className="py-2 pr-3">{e.feederId}</td>
                  <td className="py-2">
                    {actionLabel(e.action)}
                    {e.overload ? (
                      <span className="ml-2 rounded bg-amber-500 px-2 py-0.5 text-sm font-bold text-black">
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
