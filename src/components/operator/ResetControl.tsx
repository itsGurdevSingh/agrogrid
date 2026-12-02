"use client";

import { useState } from "react";
import { getReportRepository } from "@/services/report-repository";
import { resetToSeed } from "@/store/substationStore";

// Operator screens are English only (Req 15.10), so strings live here, not in the Translation_Layer.

/** Reset-to-seed control with confirmation (Req 14.6). */
export function ResetControl() {
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function confirmReset() {
    const r = resetToSeed();
    setConfirming(false);
    if (!r.ok) {
      setMessage(r.message);
      return;
    }
    setMessage("Demo data restored to the initial seed.");
    try {
      await getReportRepository().clear();
    } catch {
      setMessage("Demo data restored, but field reports could not be cleared.");
    }
  }

  return (
    <section aria-labelledby="reset-heading" className="rounded-lg border border-border p-4">
      <h2 id="reset-heading" className="mb-1 text-xl font-bold">
        Reset demo data
      </h2>
      <p className="mb-3 text-muted">
        Restores feeders, faults, compensation, rotation, action log and the demo clock to the
        initial seed.
      </p>

      {confirming ? (
        <div role="alertdialog" aria-labelledby="reset-confirm" className="rounded-lg border-2 border-danger p-3">
          <p id="reset-confirm" className="mb-3 font-bold">
            Reset all data to the initial seed? This cannot be undone.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={confirmReset}
              className="min-h-12 min-w-12 rounded-lg bg-danger px-4 py-2 font-bold text-on-accent"
            >
              Yes, reset
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              autoFocus
              className="min-h-12 min-w-12 rounded-lg border border-border px-4 py-2 font-bold"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setMessage(null);
            setConfirming(true);
          }}
          className="min-h-12 min-w-12 rounded-lg border border-danger px-4 py-2 font-bold text-danger"
        >
          Reset to seed
        </button>
      )}

      {message ? (
        <p role="status" className="mt-3 text-foreground">
          {message}
        </p>
      ) : null}
    </section>
  );
}
