"use client";

import { useState } from "react";
import { FaultIcon } from "@/components/icons";
import { useSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { getReportRepository } from "@/services/report-repository";
import { resetToSeed } from "@/store/substationStore";

// Operator screens are English only (Req 15.10), so strings live here, not in the Translation_Layer.

/** Reset-to-seed control with confirmation (Req 14.6). */
export function ResetControl() {
  const substationId = useSubstationId();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const { state } = useSubstation(substationId);

  async function confirmReset() {
    // Capture before the reset so only this substation's reports are cleared.
    const feederIds = Object.keys(state.feeders);
    const r = resetToSeed(substationId);
    setConfirming(false);
    if (!r.ok) {
      setMessage(r.message);
      return;
    }
    setMessage("Demo data restored to the initial seed.");
    try {
      await getReportRepository().clearForFeeders(feederIds);
    } catch {
      setMessage("Demo data restored, but field reports could not be cleared.");
    }
  }

  return (
    <section aria-labelledby="reset-heading" className="rounded-lg border border-border bg-surface p-4">
      <h2 id="reset-heading" className="mb-1 text-xl font-bold">
        Reset demo data
      </h2>
      <p className="mb-3 text-muted">
        Restores feeders, faults, compensation, rotation, action log and the demo clock to the
        initial seed.
      </p>

      {confirming ? (
        <div role="alertdialog" aria-labelledby="reset-confirm" className="rounded-lg border border-border bg-surface-2 p-3">
          <p id="reset-confirm" className="mb-3 flex items-start gap-2 font-bold text-foreground">
            <span aria-hidden="true" className="mt-0.5 inline-flex shrink-0">
              <FaultIcon size={20} />
            </span>
            <span>Reset this substation to the initial seed? This cannot be undone.</span>
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={confirmReset}
              className="min-h-12 min-w-12 rounded-lg bg-primary px-4 py-2 font-bold text-on-primary hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              Yes, reset
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              autoFocus
              className="min-h-12 min-w-12 rounded-lg border border-muted px-4 py-2 font-bold text-foreground hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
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
          className="min-h-12 min-w-12 rounded-lg border border-muted bg-transparent px-4 py-2 font-bold text-foreground hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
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
