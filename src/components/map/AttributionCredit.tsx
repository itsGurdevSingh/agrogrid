"use client";

import { useLanguage } from "@/hooks/useLanguage";

export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";

/** "© OpenStreetMap" credit linking to the OSM copyright page in a new context. */
export function AttributionCredit({ className = "" }: { className?: string }) {
  const { t } = useLanguage();
  return (
    <a
      href={OSM_COPYRIGHT_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("map.attribution.link")}
      className={`inline-flex min-h-12 items-center rounded-full border border-border bg-surface/85 px-4 text-sm font-semibold text-foreground underline shadow-lg backdrop-blur-md ${className}`}
    >
      {t("map.attribution.text")}
    </a>
  );
}
