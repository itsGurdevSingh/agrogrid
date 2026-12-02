"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useSubstation } from "@/hooks/useSubstation";
import { setClock } from "@/store/substationStore";

// Operator screens are English only (Req 15.10), so strings live here, not in the Translation_Layer.

/** datetime-local value (UTC wall clock, matching the schedule engine) for an epoch ms. */
function toInputValue(ms: number): string {
  return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 16) : "";
}

function fromInputValue(value: string): number {
  return value === "" ? NaN : new Date(`${value}:00Z`).getTime();
}

/** Demo_Clock control: device time or a fixed time with a speed multiplier (Req 14.7). */
export function ClockControl() {
  const { state } = useSubstation();
  const clock = state.demoClock;
  const [fixedText, setFixedText] = useState<string | null>(null);
  const [speedText, setSpeedText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fixedValue = fixedText ?? (clock.mode === "fixed" ? toInputValue(clock.fixedAtMs) : "");
  const speedValue = speedText ?? String(clock.mode === "fixed" ? clock.speedMultiplier : 1);

  function switchToDeviceTime() {
    setError(null);
    setFixedText(null);
    setSpeedText(null);
    const r = setClock({ mode: "device" });
    if (!r.ok) setError(r.message);
  }

  function applyFixed(e: FormEvent) {
    e.preventDefault();
    const fixedAtMs = fromInputValue(fixedValue);
    const speedMultiplier = Number(speedValue);
    if (!Number.isFinite(fixedAtMs)) {
      setError("Enter a valid fixed date and time.");
      return;
    }
    if (speedValue.trim() === "" || !Number.isFinite(speedMultiplier) || speedMultiplier <= 0) {
      setError("Speed multiplier must be a number greater than 0.");
      return;
    }
    const r = setClock({ mode: "fixed", fixedAtMs, speedMultiplier });
    if (r.ok) {
      setError(null);
      setFixedText(null);
      setSpeedText(null);
    } else {
      setError(r.message);
    }
  }

  return (
    <section aria-labelledby="clock-heading" className="rounded-lg border border-zinc-600 p-4">
      <h2 id="clock-heading" className="mb-1 text-xl font-bold">
        Demo clock
      </h2>
      <p className="mb-3 text-zinc-300" aria-live="polite">
        Current mode:{" "}
        {clock.mode === "device"
          ? "Device time"
          : `Fixed time (${toInputValue(clock.fixedAtMs).replace("T", " ")} UTC start, ${clock.speedMultiplier}x speed)`}
      </p>

      <button
        type="button"
        onClick={switchToDeviceTime}
        disabled={clock.mode === "device"}
        className="mb-4 min-h-12 min-w-12 rounded-lg border border-zinc-400 px-4 py-2 font-bold disabled:opacity-50"
      >
        Use device time
      </button>

      <form onSubmit={applyFixed} className="flex flex-col gap-3" noValidate>
        <label className="flex flex-col gap-1">
          <span>Fixed date and time (UTC)</span>
          <input
            type="datetime-local"
            value={fixedValue}
            onChange={(e) => setFixedText(e.target.value)}
            className="min-h-12 rounded border border-zinc-400 bg-black px-3 text-white"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span>Speed multiplier</span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={speedValue}
            onChange={(e) => setSpeedText(e.target.value)}
            className="min-h-12 rounded border border-zinc-400 bg-black px-3 text-white"
          />
        </label>
        {error ? (
          <p role="alert" className="font-bold text-red-400">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          className="min-h-12 min-w-12 rounded-lg bg-sky-400 px-4 py-2 font-bold text-black"
        >
          Set fixed time
        </button>
      </form>
    </section>
  );
}
