"use client";

import type { ReactNode } from "react";
import { SelectedSubstationContext } from "@/hooks/useSelectedSubstation";

/** Plain context carrying the Selected_Substation id to nested components. */
export function SelectedSubstationProvider({
  substationId,
  children,
}: {
  substationId: string;
  children: ReactNode;
}) {
  return (
    <SelectedSubstationContext.Provider value={substationId}>
      {children}
    </SelectedSubstationContext.Provider>
  );
}
