"use client";

import { useState } from "react";
import { useFormatTime } from "@/hooks/useFormatTime";
import { useSubstation } from "@/hooks/useSubstation";
import { formatTime } from "@/lib/format-time";
import { previewRotation, rotateShift } from "@/store/substationStore";
import type { BlockId, FeederId } from "@/lib/types";

// Operator screens are English only (Req 15.10), so strings live here, not in the Translation_Layer.

const SLOTS: readonly BlockId[] = ["A", "B", "C", "IDLE"];

/** Block start and end hours (wall clock); C ends at 06:00 the next day. */
const BLOCK_HOURS: Record<Exclude<BlockId, "IDLE">, readonly [number, number]> = {
  A: [6, 14],
  B: [14, 22],
  C: [22, 6],
};

/** Rotate Shift control with a preview and confirmation (Req 13.1, 13.2, 13.7). */
export function RotateShift() {
  const snapshot = useSubstation();
  const { timeFormat } = useFormatTime();
  const slotLabel = (slot: BlockId): string => {
    if (slot === "IDLE") return "Idle";
    const [from, to] = BLOCK_HOURS[slot];
    const at = (h: number): string => formatTime(h * 3_600_000, timeFormat, "en", 0);
    return `Block ${slot} (${at(from)}-${at(to)})`;
  };
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { feeders, faults, rotation } = snapshot.state;
  const preview = previewRotation(snapshot);
  const nameOf = (id: FeederId): string => feeders[id]?.name.en ?? id;
  const faulted = Object.keys(feeders).filter((id) =>
    faults.some((f) => f.feederId === id && !f.resolved),
  );
  const hasFault = faulted.length > 0;

  function confirm() {
    // Passing true is safe: the dialog already displayed the fault warning.
    const result = rotateShift(hasFault);
    if (result.ok) {
      setOpen(false);
      setError(null);
    } else {
      setError(result.message);
    }
  }

  function cancel() {
    setOpen(false);
    setError(null);
  }

  return (
    <section aria-labelledby="rotate-shift-heading" className="rounded-lg border-2 border-border p-4">
      <h2 id="rotate-shift-heading" className="text-lg font-semibold">
        Rotate Shift
      </h2>
      <p className="mt-1 text-sm">Advance every feeder by one slot in the rotation sequence.</p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 min-h-12 rounded-md bg-accent px-5 text-base font-semibold text-on-accent hover:opacity-90 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent"
      >
        Rotate Shift
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rotate-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-lg border-2 border-border bg-surface p-5 text-foreground shadow-xl">
            <h3 id="rotate-dialog-title" className="text-lg font-bold">
              Confirm rotation
            </h3>

            <table className="mt-3 w-full text-left text-sm">
              <caption className="sr-only">Current and new rotation sequence</caption>
              <thead>
                <tr>
                  <th className="py-1 pr-2">Slot</th>
                  <th className="py-1 pr-2">Current</th>
                  <th className="py-1">New</th>
                </tr>
              </thead>
              <tbody>
                {SLOTS.map((slot, i) => (
                  <tr key={slot} className="border-t border-border">
                    <th scope="row" className="py-1 pr-2 font-medium">
                      {slotLabel(slot)}
                    </th>
                    <td className="py-1 pr-2">{nameOf(rotation.slots[i])}</td>
                    <td className="py-1 font-semibold">{nameOf(preview.slots[i])}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {hasFault && (
              <div
                role="alert"
                className="mt-3 rounded-md border-2 border-accent bg-surface p-3 text-sm font-medium text-foreground"
              >
                Warning: {faulted.map(nameOf).join(", ")} {faulted.length === 1 ? "has" : "have"} an
                unresolved fault. The unresolved fault will keep the feeder in FAULT status after the
                rotation. Confirm to rotate anyway.
              </div>
            )}

            {error !== null && (
              <p role="alert" className="mt-3 text-sm font-medium text-danger">
                {error}
              </p>
            )}

            <div className="mt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={cancel}
                className="min-h-12 rounded-md border border-border px-5 text-base font-medium focus:outline-none focus-visible:ring-4 focus-visible:ring-accent"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirm}
                className="min-h-12 rounded-md bg-accent px-5 text-base font-semibold text-on-accent hover:opacity-90 focus:outline-none focus-visible:ring-4 focus-visible:ring-accent"
              >
                {hasFault ? "Rotate anyway" : "Confirm rotation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
