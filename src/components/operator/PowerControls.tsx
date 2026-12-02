"use client";

import { useEffect, useRef, useState } from "react";
import { useNow } from "@/hooks/useNow";
import { useSubstation } from "@/hooks/useSubstation";
import type { FeederId, FeederStatus } from "@/lib/types";
import { getEffectiveStatuses, powerOff, powerOn } from "@/store/substationStore";

// Operator screens are English only (Req 15.10), so strings live here, not in the Translation_Layer.

interface PendingOverload {
  feederId: FeederId;
  activeFeederIds: FeederId[];
}

const STATUS_LABEL: Record<FeederStatus, string> = {
  ACTIVE: "Active",
  QUEUED: "Queued",
  FAULT: "Fault",
  COMPENSATION: "Compensation",
};

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Per-feeder power toggles with an Overload_Warning confirmation (Req 11.1-11.6). */
export default function PowerControls() {
  const snapshot = useSubstation();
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
      const result = powerOff(feederId);
      if (!result.ok) setError(result.message);
      return;
    }
    const result = powerOn(feederId);
    if (result.ok) return;
    if (result.code === "OVERLOAD_WARNING") {
      setPending({ feederId, activeFeederIds: result.activeFeederIds ?? [] });
    } else {
      setError(result.message);
    }
  }

  function confirm(): void {
    if (pending === null) return;
    const result = powerOn(pending.feederId, true);
    setPending(null);
    if (!result.ok) setError(result.message);
  }

  function decline(): void {
    setPending(null);
  }

  return (
    <section aria-labelledby="power-controls-heading" className="space-y-3">
      <h2 id="power-controls-heading" className="text-2xl font-extrabold text-foreground">
        Feeder power
      </h2>

      {error !== null && (
        <p role="alert" className="rounded-lg border-2 border-accent bg-surface p-3 text-base text-accent">
          {error}
        </p>
      )}

      <ul className="space-y-3">
        {feeders.map((feeder) => {
          const status = statuses?.[feeder.id] ?? null;
          const isOn = status === "ACTIVE";
          const faulted = status === "FAULT";
          return (
            <li
              key={feeder.id}
              className="flex items-center justify-between gap-4 rounded-lg border-2 border-border bg-surface p-4"
            >
              <div>
                <p className="text-xl font-bold text-foreground">{feeder.name.en}</p>
                <p className="text-base text-foreground" data-testid={`power-status-${feeder.id}`}>
                  Status: {status === null ? "…" : STATUS_LABEL[status]}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isOn}
                aria-label={`Power for ${feeder.name.en}`}
                disabled={status === null || faulted}
                onClick={() => toggle(feeder.id, isOn)}
                className="h-14 min-w-28 rounded-lg border-2 border-accent px-4 text-xl font-extrabold disabled:cursor-not-allowed disabled:opacity-50 aria-checked:bg-accent aria-checked:text-on-accent"
              >
                {isOn ? "On" : "Off"}
              </button>
            </li>
          );
        })}
      </ul>

      {pending !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="overload-title"
            aria-describedby="overload-desc"
            className="w-full max-w-md space-y-4 rounded-lg border-2 border-accent bg-surface p-5"
          >
            <h3 id="overload-title" className="text-2xl font-extrabold text-accent">
              Overload warning
            </h3>
            <p id="overload-desc" className="text-lg text-foreground">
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
                className="h-14 flex-1 rounded-lg border-2 border-border px-4 text-xl font-bold text-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirm}
                className="h-14 flex-1 rounded-lg border-2 border-accent bg-accent px-4 text-xl font-extrabold text-on-accent"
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
