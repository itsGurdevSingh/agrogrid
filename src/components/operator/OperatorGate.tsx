"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { ChevronLeftIcon } from "@/components/icons/ChevronLeftIcon";
import { useSubstationId } from "@/hooks/useSelectedSubstation";
import { getSubstation } from "@/lib/seed";
import {
  INITIAL_PIN_GATE_STATE,
  deserializePinGateState,
  remainingLockSeconds,
  serializePinGateState,
  submitPin,
} from "@/lib/pin-gate";
import type { PinGateState } from "@/lib/pin-gate";

/** sessionStorage keys: cleared by the browser when the session ends (Req 10.7). */
const UNLOCK_KEY = "agrogrid.operator.unlocked.v1";
const GATE_STATE_KEY = "agrogrid.operator.pingate.v1";

// Operator screens are English only (Req 15.10), so strings live here, not in the Translation_Layer.

const unlockListeners = new Set<() => void>();

function subscribeUnlock(listener: () => void): () => void {
  unlockListeners.add(listener);
  return () => {
    unlockListeners.delete(listener);
  };
}

function readUnlocked(): boolean {
  try {
    return window.sessionStorage.getItem(UNLOCK_KEY) === "1";
  } catch {
    return false;
  }
}

function serverUnlocked(): null {
  return null;
}

function writeUnlocked(): void {
  try {
    window.sessionStorage.setItem(UNLOCK_KEY, "1");
  } catch {
    // Storage unavailable: the gate stays unlocked for this page view only (below).
  }
  for (const l of Array.from(unlockListeners)) l();
}

function readGateState(): PinGateState {
  try {
    return deserializePinGateState(window.sessionStorage.getItem(GATE_STATE_KEY));
  } catch {
    return INITIAL_PIN_GATE_STATE;
  }
}

function writeGateState(state: PinGateState): void {
  try {
    window.sessionStorage.setItem(GATE_STATE_KEY, serializePinGateState(state));
  } catch {
    // Ignore: lockout then lasts only for this page view.
  }
}

export interface OperatorGateProps {
  /** Operator controls, rendered only after the PIN is accepted. */
  children: ReactNode;
}

/** Link back to the Overview screen, shown on the PIN form and the unlocked panel (Req 15.10: English only). */
function BackToOverview() {
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-base font-semibold text-foreground hover:bg-surface-2"
    >
      <ChevronLeftIcon size={20} />
      Back to Overview
    </Link>
  );
}

/**
 * Names the Selected_Substation at the top of the unlocked panel (Req 48.9).
 * Operator screens are English only, so the English name is used. Child
 * controls read the same id from SelectedSubstationProvider via useSubstationId.
 */
function SubstationBanner() {
  const substationId = useSubstationId();
  const name = getSubstation(substationId)?.name.en ?? substationId;
  return (
    <p className="min-w-0 break-words text-[15px] text-muted">
      Controlling substation: <span className="font-semibold text-foreground">{name}</span>
    </p>
  );
}

/** PIN gate for the Operator_Panel. The PIN is a demo credential with no real security. */
export function OperatorGate({ children }: OperatorGateProps) {
  // null on the server and during hydration.
  const storedUnlocked = useSyncExternalStore<boolean | null>(
    subscribeUnlock,
    readUnlocked,
    serverUnlocked,
  );
  const [unlockedInMemory, setUnlockedInMemory] = useState(false);

  if (storedUnlocked === null) {
    return <p className="text-muted">Loading…</p>;
  }
  if (storedUnlocked || unlockedInMemory) {
    return (
      <div className="space-y-6">
        <BackToOverview />
        <SubstationBanner />
        {children}
      </div>
    );
  }
  return <PinForm onUnlock={() => { setUnlockedInMemory(true); writeUnlocked(); }} />;
}

function PinForm({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState("");
  const [gate, setGate] = useState<PinGateState>(() => readGateState());
  const [error, setError] = useState<string | null>(null);
  // Real device time drives the lockout, independent of the Demo_Clock.
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const inputRef = useRef<HTMLInputElement>(null);

  const remaining = remainingLockSeconds(gate, nowMs);
  const locked = remaining > 0;

  useEffect(() => {
    if (!locked) return;
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [locked]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const now = Date.now();
    setNowMs(now);
    const result = submitPin(gate, pin, now);
    setGate(result.state);
    writeGateState(result.state);
    setPin("");
    switch (result.outcome) {
      case "unlocked":
        setError(null);
        onUnlock();
        return;
      case "wrong":
        setError("Incorrect PIN. Try again.");
        break;
      case "locked-out":
        setError("Incorrect PIN. Too many attempts.");
        break;
      case "blocked":
        setError(null);
        break;
    }
    inputRef.current?.focus();
  }

  return (
    <section className="mx-auto w-full max-w-md space-y-6" aria-labelledby="operator-gate-title">
      <BackToOverview />
      <h1 id="operator-gate-title" className="text-2xl font-semibold">
        Operator access
      </h1>

      <p
        role="note"
        className="rounded-lg border border-border bg-surface-2 p-3 text-base text-foreground"
      >
        Demo credential: the PIN is for demonstration only and provides no real security.
      </p>

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <label htmlFor="operator-pin" className="block text-base font-semibold">
          Enter PIN
        </label>
        <input
          ref={inputRef}
          id="operator-pin"
          name="pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={8}
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          disabled={locked}
          aria-invalid={error !== null}
          aria-describedby="operator-pin-status"
          className="h-14 w-full rounded-lg border border-muted bg-surface-2 px-4 text-xl tracking-widest text-foreground disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={locked || pin.length === 0}
          className="h-14 w-full rounded-lg border border-primary bg-primary px-4 text-lg font-semibold text-on-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          Unlock
        </button>
      </form>

      <div id="operator-pin-status" aria-live="polite" className="space-y-2">
        {error !== null && (
          <p role="alert" className="text-base font-semibold text-foreground">
            {error}
          </p>
        )}
        {locked && (
          <p className="text-base font-semibold text-foreground">
            PIN entry is blocked. Try again in {remaining} second{remaining === 1 ? "" : "s"}.
          </p>
        )}
      </div>
    </section>
  );
}
