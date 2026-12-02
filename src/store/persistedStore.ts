/**
 * Tiny localStorage-backed external store, shared by the farmer preference
 * stores. SSR-safe: nothing touches `window` at import time. Storage is read
 * lazily on the first client-side access. Snapshots keep the same reference
 * until the state changes, so they are safe for useSyncExternalStore.
 */

export interface PersistedStore<T> {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => T;
  /** Value for server rendering and hydration; always the initial value. */
  getServerSnapshot: () => T;
  /** Replaces the state, persists it and notifies subscribers. */
  set: (next: T) => void;
  /** Test helper: forget in-memory state and re-read storage on next access. */
  __reload: () => void;
}

export interface PersistedStoreOptions<T> {
  key: string;
  initial: T;
  /** Turns the raw stored string (or null) into a valid state. Must not throw. */
  parse: (raw: string | null) => T;
  serialize: (value: T) => string;
}

function getStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function createPersistedStore<T>(
  options: PersistedStoreOptions<T>,
): PersistedStore<T> {
  const { key, initial, parse, serialize } = options;
  let state: T = initial;
  let hydrated = false;
  const listeners = new Set<() => void>();
  let storageListenerAttached = false;

  function readStorage(): T {
    const storage = getStorage();
    if (!storage) return initial;
    let raw: string | null = null;
    try {
      raw = storage.getItem(key);
    } catch {
      raw = null;
    }
    try {
      return parse(raw);
    } catch {
      return initial;
    }
  }

  function ensureHydrated(): void {
    if (hydrated) return;
    if (getStorage() === null) return; // server: stay on the initial value
    hydrated = true;
    state = readStorage();
  }

  function emit(): void {
    for (const listener of Array.from(listeners)) {
      try {
        listener();
      } catch {
        // A faulty subscriber must not break the others.
      }
    }
  }

  function onStorage(event: StorageEvent): void {
    if (event.key !== null && event.key !== key) return;
    hydrated = true;
    state = readStorage();
    emit();
  }

  function attachStorageListener(): void {
    if (storageListenerAttached || typeof window === "undefined") return;
    storageListenerAttached = true;
    window.addEventListener("storage", onStorage);
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      attachStorageListener();
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot() {
      ensureHydrated();
      return state;
    },
    getServerSnapshot() {
      return initial;
    },
    set(next) {
      ensureHydrated();
      state = next;
      const storage = getStorage();
      if (storage) {
        try {
          storage.setItem(key, serialize(next));
        } catch {
          // Quota or privacy mode: keep working in memory.
        }
      }
      emit();
    },
    __reload() {
      hydrated = false;
      state = initial;
    },
  };
}
