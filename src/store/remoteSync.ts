/**
 * Server sync. When the server has a database (`MONGODB_URI`), every screen loads the substation
 * from it, polls for changes, and the signed-in operator's local changes are written back.
 * Without a server (local development, tests) the app keeps working on browser storage only.
 */
import { parseOps, type OpsState } from "@/lib/ops-state";
import { applyServerOps, getOps, onLocalOpsWrite, setStaffSession, getStaffSession } from "./opsStore";
import { applyServerState, getSnapshot, onLocalCommit, serializeSnapshot } from "./substationStore";

export type SyncMode = "unknown" | "remote" | "local";

interface Bundle {
  version: number;
  state: string;
  ops: OpsState;
}

const POLL_MS = 5000;
const PUSH_DELAY_MS = 400;

let mode: SyncMode = "unknown";
const modeListeners = new Set<() => void>();
const versions = new Map<string, number>();
const started = new Set<string>();
const dirty = new Set<string>();
const pushing = new Set<string>();
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let hooksAttached = false;
let sessionChecked = false;
let lastError: string | null = null;

function setMode(next: SyncMode): void {
  if (mode === next) return;
  mode = next;
  for (const l of Array.from(modeListeners)) l();
}

export const getSyncMode = (): SyncMode => mode;
export const getServerSyncMode = (): SyncMode => "unknown";
export const getSyncError = (): string | null => lastError;

export function subscribeSyncMode(listener: () => void): () => void {
  modeListeners.add(listener);
  return () => {
    modeListeners.delete(listener);
  };
}

/** Applies a copy from the server to both stores. */
export function applyBundle(substationId: string, bundle: Bundle): void {
  versions.set(substationId, bundle.version);
  applyServerState(substationId, bundle.state);
  applyServerOps(substationId, parseOps(JSON.stringify(bundle.ops), substationId));
}

async function fetchBundle(substationId: string): Promise<Bundle | null> {
  const res = await fetch(`/api/sync?substation=${encodeURIComponent(substationId)}`, { cache: "no-store" });
  if (res.status === 503) {
    setMode("local");
    return null;
  }
  if (!res.ok) return null;
  setMode("remote");
  return (await res.json()) as Bundle;
}

async function pull(substationId: string): Promise<void> {
  if (mode === "local" || dirty.has(substationId) || pushing.has(substationId)) return;
  try {
    const bundle = await fetchBundle(substationId);
    // A local change may have happened while the request was in flight; it wins until pushed.
    if (bundle !== null && !dirty.has(substationId) && !pushing.has(substationId) && bundle.version !== versions.get(substationId)) {
      applyBundle(substationId, bundle);
    }
  } catch {
    // Offline: keep the browser copy and try again on the next poll.
  }
}

async function push(substationId: string): Promise<void> {
  const base = versions.get(substationId);
  if (base === undefined || mode !== "remote") return;
  dirty.delete(substationId);
  pushing.add(substationId);
  try {
    const ops = getOps(substationId);
    const res = await fetch("/api/sync", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ substationId, baseVersion: base, state: serializeSnapshot(getSnapshot(substationId)), ops: { ...ops, users: [] } }),
    });
    const data = (await res.json().catch(() => null)) as (Bundle & { error?: string; current?: Bundle }) | null;
    if (res.ok && data !== null) {
      lastError = null;
      applyBundle(substationId, data);
    } else {
      // Not allowed or someone else wrote first: go back to the server copy.
      lastError = data?.error ?? "Your change was not saved";
      const current = data?.current ?? (await fetchBundle(substationId));
      if (current !== null && current !== undefined) applyBundle(substationId, current);
    }
  } catch {
    // Offline: try again later.
    dirty.add(substationId);
  } finally {
    pushing.delete(substationId);
  }
}

function schedulePush(): void {
  if (pushTimer !== null) return;
  pushTimer = setTimeout(() => {
    pushTimer = null;
    for (const id of Array.from(dirty)) void push(id);
  }, PUSH_DELAY_MS);
}

function markDirty(substationId: string): void {
  if (mode !== "remote" || !versions.has(substationId)) return;
  // Only the signed-in operator of this substation may write; others' changes stay local and are replaced.
  const s = getStaffSession();
  dirty.add(substationId);
  if (s === null || s.substationId !== substationId) {
    dirty.delete(substationId);
    void pull(substationId);
    return;
  }
  schedulePush();
}

async function checkSession(): Promise<void> {
  if (sessionChecked) return;
  sessionChecked = true;
  try {
    const res = await fetch("/api/staff/session", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { user: { id: string } | null; substationId?: string };
    const local = getStaffSession();
    if (data.user === null || data.substationId === undefined) {
      if (local !== null) setStaffSession(null);
    } else if (local === null || local.userId !== data.user.id) {
      setStaffSession({ substationId: data.substationId, userId: data.user.id });
    }
  } catch {
    // Keep the local session while offline.
  }
}

function attach(): void {
  if (hooksAttached || typeof window === "undefined") return;
  hooksAttached = true;
  onLocalCommit(markDirty);
  onLocalOpsWrite(markDirty);
  pollTimer = setInterval(() => {
    if (document.visibilityState !== "visible") return;
    for (const id of Array.from(started)) void pull(id);
  }, POLL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") for (const id of Array.from(started)) void pull(id);
  });
}

/** Starts syncing one substation (idempotent). Safe to call during render effects. */
export function startSync(substationId: string): void {
  if (typeof window === "undefined" || started.has(substationId)) return;
  started.add(substationId);
  attach();
  void (async () => {
    try {
      const bundle = await fetchBundle(substationId);
      if (bundle !== null) {
        applyBundle(substationId, bundle);
        await checkSession();
      }
    } catch {
      // No server reachable: stay on browser storage.
      if (mode === "unknown") setMode("local");
    }
  })();
}

/** Waits until the first answer tells whether a server is there. */
export async function resolveMode(substationId: string): Promise<SyncMode> {
  startSync(substationId);
  for (let i = 0; i < 50 && mode === "unknown"; i += 1) await new Promise((r) => setTimeout(r, 100));
  return mode;
}

/** For tests. */
export function __stopSyncForTests(): void {
  if (pollTimer !== null) clearInterval(pollTimer);
  pollTimer = null;
}
