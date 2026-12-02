"use client";

import { useCallback, useSyncExternalStore } from "react";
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
  return useSyncExternalStore(subscribeTo, read, readServer);
}
