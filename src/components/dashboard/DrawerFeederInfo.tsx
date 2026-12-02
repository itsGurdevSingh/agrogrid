"use client";

import { useLanguage } from "@/hooks/useLanguage";
import type { Feeder } from "@/lib/types";

export interface DrawerFeederInfoProps {
  feeder: Feeder;
}

/**
 * Transformer_IDs (as stored, never translated) and Landmark names in the
 * selected language, as two plain lists. Requirements: 51.1, 51.7
 */
export function DrawerFeederInfo({ feeder }: DrawerFeederInfoProps) {
  const { lang, t } = useLanguage();

  return (
    <section
      aria-label={`${t("drawer.transformers")}, ${t("drawer.landmarks")}`}
      data-testid="drawer-feeder-info"
      className="grid min-w-0 gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2 md:p-5"
    >
      <div className="min-w-0">
        <h3 className="text-base font-semibold">{t("drawer.transformers")}</h3>
        <ul data-testid="drawer-transformers" className="mt-2 flex flex-col gap-1">
          {feeder.transformers.map((tr) => (
            <li key={tr.id} className="min-w-0 break-words text-sm tabular-nums text-muted">
              {tr.id}
            </li>
          ))}
        </ul>
      </div>
      <div className="min-w-0">
        <h3 className="text-base font-semibold">{t("drawer.landmarks")}</h3>
        <ul data-testid="drawer-landmarks" className="mt-2 flex flex-col gap-1">
          {feeder.landmarks.map((lm) => (
            <li
              key={lm.name.en}
              lang={lang}
              className="min-w-0 break-words text-sm text-muted"
            >
              {lm.name[lang]}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
