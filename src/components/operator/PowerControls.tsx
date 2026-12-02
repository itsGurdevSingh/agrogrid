"use client";

import { useEffect, useRef, useState } from "react";
import { useNow } from "@/hooks/useNow";
import { useSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { FaultIcon } from "@/components/icons";
import { StatusPill } from "@/components/StatusPill";
import type { FeederId } from "@/lib/types";
import { getEffectiveStatuses, powerOff, powerOn } from "@/store/substationStore";

// Operator screens are English only (Req 15.10), so strings live here, not in the Translation_Layer.

interface PendingOverload {
  feederId: FeederId;
  activeFeederIds: FeederId[];
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Per-feeder power toggles with an Overload_Warning confirmation (Req 11.1-11.6). */
export default function PowerControls() {
  const substationId = useSubstationId();
  const snapshot = useSubstation(substationId);
  const now = useNow();
  const [pending, setPending] = useState<PendingOverload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  const feeders = Object.values(snapshot.state.feeders);
  const statuses = now === null ? null : getEffectiveStatuses(snapshot, now);
  const nameOf = (id: FeederId): string => snapshot.state.feeders[id]?.name.en ?? id;

  useEffect(() => {
    if (pending !== null) cancelRef.current?.focus();
  }, [pending]);

  function toggle(feederId: FeederId, isOn: boolean): void {
    setError(null);
    if (isOn) {
      const result = powerOff(substationId, feederId);
      if (!result.ok) setError(result.message);
      return;
    }
    const result = powerOn(substationId, feederId);
    if (result.ok) return;
    if (result.code === "OVERLOAD_WARNING") {
      setPending({ feederId, activeFeederIds: result.activeFeederIds ?? [] });
    } else {
      setError(result.message);
    }
  }

  function confirm(): void {
    if (pending === null) return;
    const result = powerOn(substationId, pending.feederId, true);
    setPending(null);
    if (!result.ok) setError(result.message);
  }

  function decline(): void {
    setPending(null);
  }

  return (
    <section aria-labelledby="power-controls-heading" className="space-y-4">
      <h2 id="power-controls-heading" className="text-base font-semibold text-foreground">
        Feeder power
      </h2>

      {error !== null && (
        <p role="alert" className="rounded-lg border border-border bg-surface-2 p-3 text-base text-foreground">
          {error}
        </p>
      )}

      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-border text-base text-muted">
              <th scope="col" className="px-4 py-3 font-semibold">
                Feeder
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Status
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Power
              </th>
            </tr>
          </thead>
          <tbody>
            {feeders.map((feeder) => {
              const status = statuses?.[feeder.id] ?? null;
              const isOn = status === "ACTIVE";
              const faulted = status === "FAULT";
              const action = isOn ? "Switch off" : "Switch on";
              return (
                <tr key={feeder.id} className="border-b border-border last:border-b-0">
                  <th scope="row" className="px-4 py-3 text-[15px] font-semibold text-foreground">
                    {feeder.name.en}
                  </th>
                  <td className="px-4 py-3" data-testid={`power-status-${feeder.id}`}>
                    {status === null ? (
                      <span className="text-base text-muted">…</span>
                    ) : (
                      <StatusPill status={status} />
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      aria-label={`${action} ${feeder.name.en}`}
                      disabled={status === null || faulted}
                      onClick={() => toggle(feeder.id, isOn)}
                      className="h-12 min-w-28 whitespace-nowrap rounded-lg border border-muted bg-transparent px-4 text-base font-semibold text-foreground hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {action}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {pending !== null && (
        <div className="fixed inset-0 z-(--z-sheet) flex items-center justify-center bg-black/80 p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="overload-title"
            aria-describedby="overload-desc"
            className="max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100vw-2rem)] min-w-0 space-y-4 overflow-y-auto break-words rounded-lg border border-border bg-surface-2 p-5 md:max-w-md"
          >
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="inline-flex text-foreground">
                <FaultIcon size={28} />
              </span>
              <h3 id="overload-title" className="text-base font-semibold text-foreground">
                Overload warning
              </h3>
            </div>
            <p id="overload-desc" className="text-[15px] text-foreground">
              Switching on {nameOf(pending.feederId)} while{" "}
              {joinNames(pending.activeFeederIds.map(nameOf))}{" "}
              {pending.activeFeederIds.length === 1 ? "is" : "are"} active risks overloading the
              substation. Switch on anyway?
            </p>
            <div className="flex gap-3">
              <button
                ref={cancelRef}
                type="button"
                onClick={decline}
                className="h-12 flex-1 rounded-lg border border-muted px-4 text-base font-semibold text-foreground hover:bg-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirm}
                className="h-12 flex-1 rounded-lg bg-primary px-4 text-base font-semibold text-on-primary"
              >
                Switch on anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}