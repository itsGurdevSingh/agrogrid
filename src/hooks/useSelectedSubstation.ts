"use client";

import { createContext, useContext } from "react";
import { DEFAULT_SUBSTATION_ID } from "@/lib/seed";
import { useAreaSelection } from "@/store/areaStore";

/** Context value is null outside a SelectedSubstationProvider. */
export const SelectedSubstationContext = createContext<string | null>(null);

/**
 * The Selected_Substation id from the persisted Area_Selection, or the default
 * substation when none is stored. The area store's server snapshot is null, so
 * the server render and first client render both yield DEFAULT_SUBSTATION_ID.
 */
export function useSelectedSubstationId(): string {
  const area = useAreaSelection();
  return area?.substationId ?? DEFAULT_SUBSTATION_ID;
}

/**
 * Reads the substation id from SelectedSubstationProvider. Outside the provider
 * it throws in development and falls back to the default id in production.
 */
export function useSubstationId(): string {
  const id = useContext(SelectedSubstationContext);
  if (id !== null) return id;
  if (process.env.NODE_ENV !== "production") {
    throw new Error("useSubstationId must be used within a SelectedSubstationProvider");
  }
  return DEFAULT_SUBSTATION_ID;
}
