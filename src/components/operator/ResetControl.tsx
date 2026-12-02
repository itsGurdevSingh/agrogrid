"use client";

import { useState } from "react";
import { resetToSeed } from "@/store/substationStore";

// Operator screens are English only (Req 15.10), so strings live here, not in the Translation_Layer.

/** Reset-to-seed control with confirmation (Req 14.6). */
export function ResetControl() {
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function confirmReset() {
    const r = resetToSeed();
    setConfirming(false);
    setMessage(r.ok ? "Demo data restored to the initial seed." : r.message);
  }

  return (
    <section aria-labelledby="reset-heading" className="rounded-lg border border-zinc-600 p-4">
      <h2 id="reset-heading" className="mb-1 text-xl font-bold">
        Reset demo data
      </h2>
      <p className="mb-3 text-zinc-300">
        Restores feeders, faults, compensation, rotation, action log and the demo clock to the
        initial seed.
      </p>

      {confirming ? (
        <div role="alertdialog" aria-labelledby="reset-confirm" className="rounded-lg border-2 border-red-400 p-3">
          <p id="reset-confirm" className="mb-3 font-bold">
            Reset all data to the initial seed? This cannot be undone.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={confirmReset}
              className="min-h-12 min-w-12 rounded-lg bg-red-400 px-4 py-2 font-bold text-black"
            >
              Yes, reset
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              autoFocus
              className="min-h-12 min-w-12 rounded-lg border border-zinc-400 px-4 py-2 font-bold"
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
          className="min-h-12 min-w-12 rounded-lg border border-red-400 px-4 py-2 font-bold text-red-300"
        >
          Reset to seed
        </button>
      )}

      {message ? (
        <p role="status" className="mt-3 text-zinc-200">
          {message}
        </p>
      ) : null}
    </section>
  );
}
