"use client";

import { useSyncExternalStore } from "react";
import {
  getServerSnapshot,
  getSnapshot,
  subscribe,
  type SubstationSnapshot,
} from "@/store/substationStore";

/** Live substation snapshot. Server and hydration render use Seed_Data. */
export function useSubstation(): SubstationSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
