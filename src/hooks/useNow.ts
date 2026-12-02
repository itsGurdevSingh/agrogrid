"use client";

import { useSyncExternalStore } from "react";
import { computeNow } from "@/lib/clock";
import { useSelectedSubstationId } from "./useSelectedSubstation";
import { useSubstation } from "./useSubstation";

/**
 * Shared one-second ticker over the device clock. The device time is read
 * only here, at the edge, and passed into the pure `computeNow`.
 * The interval runs only while at least one component is subscribed.
 */
let tickMs: number | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function subscribeTick(listener: () => void): () => void {
  listeners.add(listener);
  if (timer === null) {
    timer = setInterval(() => {
      tickMs = Date.now();
      for (const l of Array.from(listeners)) l();
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
      tickMs = null; // never reuse a stale reading after the ticker stops
    }
  };
}

function getTick(): number {
  if (tickMs === null) tickMs = Date.now();
  return tickMs;
}

function getServerTick(): null {
  return null;
}

/**
 * Current simulated time (epoch ms): the Demo_Clock applied to the device
 * time, refreshed every second. Returns `null` on the server and during
 * hydration, so time-dependent text must render a placeholder until it is
 * a number. This avoids hydration mismatches.
 */
export function useNow(): number | null {
  const realNowMs = useSyncExternalStore<number | null>(subscribeTick, getTick, getServerTick);
  const { state } = useSubstation(useSelectedSubstationId());
  return realNowMs === null ? null : computeNow(state.demoClock, realNowMs);
}
