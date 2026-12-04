"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { startSync } from "@/store/remoteSync";
import {
  getServerSnapshot,
  getSnapshot,
  subscribe,
  type SubstationSnapshot,
} from "@/store/substationStore";

/**
 * Live snapshot of one substation. Server and hydration render use Seed_Data.
 */
export function useSubstation(substationId: string): SubstationSnapshot {
  const subscribeTo = useCallback(
    (listener: () => void) => subscribe(substationId, listener),
    [substationId],
  );
  const read = useCallback(() => getSnapshot(substationId), [substationId]);
  const readServer = useCallback(() => getServerSnapshot(substationId), [substationId]);
  // Loads the server copy (when a server is configured) and keeps it fresh.
  useEffect(() => startSync(substationId), [substationId]);
  return useSyncExternalStore(subscribeTo, read, readServer);
}
