"use client";

import { useEffect, useReducer } from "react";
import { Icon } from "@/components/icons";
import { useLanguage } from "@/hooks/useLanguage";
import { ATTRIBUTION_REVEAL_MS, attributionReducer } from "@/lib/attribution";
import { AttributionCredit } from "./AttributionCredit";

export interface InfoButtonProps {
  /** Increment whenever the farmer pans, zooms or taps the map; collapses the credit. */
  interactionCount?: number;
  className?: string;
}

/**
 * Shows the attribution credit when the map appears, collapses it into an
 * Info_Button after 5 s or on map interaction, and re-reveals it on press.
 */
export function InfoButton({ interactionCount = 0, className = "" }: InfoButtonProps) {
  const { t } = useLanguage();
  const [state, dispatch] = useReducer(attributionReducer, "revealed");
  // Re-keyed on every reveal so each reveal gets its own fresh 5 s timer.
  const [revealId, bumpReveal] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    if (state !== "revealed") return;
    const id = setTimeout(() => dispatch("timeout"), ATTRIBUTION_REVEAL_MS);
    return () => clearTimeout(id);
  }, [state, revealId]);

  useEffect(() => {
    if (interactionCount > 0) dispatch("interact");
  }, [interactionCount]);

  if (state === "revealed") {
    return <AttributionCredit className={className} />;
  }

  return (
    <button
      type="button"
      aria-label={t("map.attribution.info")}
      onClick={() => {
        dispatch("infoPressed");
        bumpReveal();
      }}
      className={`inline-flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface/85 text-foreground shadow-lg backdrop-blur-md hover:bg-accent hover:text-on-accent focus-visible:outline-2 focus-visible:outline-accent ${className}`}
    >
      <Icon>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5" />
        <path d="M12 8h.01" />
      </Icon>
    </button>
  );
}
