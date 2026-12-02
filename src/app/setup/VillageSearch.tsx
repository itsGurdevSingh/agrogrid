"use client";

import { useId, useMemo, useState, type ChangeEvent } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { searchVillages } from "@/lib/search";
import { SEED_SUBSTATIONS } from "@/lib/seed";
import type { DemoSubstation } from "@/lib/types";
import type { PinVillageSelection } from "./PinCodeField";

export interface VillageSearchProps {
  onSelect: (selection: PinVillageSelection) => void;
  substations?: readonly DemoSubstation[];
}

/** Village-name search over Seed_Data. Results are computed synchronously on every keystroke. */
export function VillageSearch({ onSelect, substations = SEED_SUBSTATIONS }: VillageSearchProps) {
  const { t, lang } = useLanguage();
  const inputId = useId();
  const [text, setText] = useState("");

  const hits = useMemo(() => searchVillages(text, substations), [text, substations]);
  const searching = text.trim() !== "";

  const substationName = (id: string): string => {
    const s = substations.find((x) => x.id === id);
    return s ? s.name[lang] : id;
  };

  return (
    <div className="min-w-0 space-y-4">
      <div className="space-y-2">
        <label htmlFor={inputId} className="block text-sm text-muted">
          {t("setup.village.label")}
        </label>
        <input
          id={inputId}
          type="text"
          autoComplete="off"
          value={text}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setText(e.target.value)}
          className="min-h-12 w-full min-w-0 rounded-lg border border-border bg-surface-2 px-3 text-[15px] text-foreground"
        />
      </div>

      <div aria-live="polite" className="min-w-0">
        {searching && hits.length === 0 && (
          <p className="break-words text-sm text-foreground">
            {t("setup.village.noResult")} {t("setup.village.tryPin")}
          </p>
        )}
        {hits.length > 0 && (
          <ul className="space-y-2">
            {hits.map((h) => (
              <li key={h.villageId}>
                <button
                  type="button"
                  onClick={() => onSelect({ pinCode: h.pinCode, villageRef: h.villageId })}
                  className="min-h-12 w-full min-w-0 break-words rounded-lg border border-border bg-surface px-4 py-3 text-left hover:bg-surface-2"
                >
                  <span className="block text-[15px] text-foreground">{h.name[lang]}</span>
                  <span className="block text-sm text-muted">
                    <span className="tabular-nums">{h.pinCode}</span>
                    {" · "}
                    {h.servingSubstationIds.map(substationName).join(", ")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
