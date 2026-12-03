"use client";

import { useRef, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/hooks/useLanguage";
import type { PowerFilter } from "@/lib/feeder-view";
import type { TranslationKey } from "@/lib/translate";

const OPTIONS: ReadonlyArray<{
  id: Exclude<PowerFilter, "ALL">;
  symbol: string;
  label: TranslationKey;
  desc: TranslationKey;
}> = [
  { id: "ON", symbol: "●", label: "filter.on", desc: "filter.on.desc" },
  { id: "OFF", symbol: "○", label: "filter.off", desc: "filter.off.desc" },
  { id: "UPCOMING", symbol: "◷", label: "filter.upcoming", desc: "filter.upcoming.desc" },
  { id: "CUT", symbol: "!", label: "filter.cut", desc: "filter.cut.desc" },
];

const LABEL_BY_FILTER: Record<PowerFilter, TranslationKey> = {
  ALL: "filter.allShort",
  ON: "filter.on",
  OFF: "filter.off",
  UPCOMING: "filter.upcoming",
  CUT: "filter.cut",
};

/** The "Filter ▾" button next to the Today title, and its status dialog. */
export function PowerFilterControl({
  value,
  onChange,
}: {
  value: PowerFilter;
  onChange: (next: PowerFilter) => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const label =
    value === "ALL" ? t("filter.label") : t("filter.labelValue", { value: t(LABEL_BY_FILTER[value]) });

  const choose = (next: PowerFilter) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="t-control flex min-h-11 shrink-0 items-center gap-[9px] rounded-lg border border-line bg-panel px-[15px] py-2.5 text-ink"
      >
        <span className="whitespace-nowrap">{label}</span>
        <span aria-hidden="true" className="text-muted">
          ▾
        </span>
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        eyebrow={t("filter.eyebrow")}
        title={t("filter.title")}
        closeButton
        returnFocusRef={buttonRef}
      >
        <p className="t-body text-muted">{t("filter.desc")}</p>
        <ul className="flex flex-col gap-2">
          {OPTIONS.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => choose(o.id)}
                aria-pressed={value === o.id}
                className={`flex min-h-12 w-full items-center gap-3 rounded-lg border bg-panel p-[11px] text-left ${
                  value === o.id ? "border-ink" : "border-line"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="t-control flex size-[30px] shrink-0 items-center justify-center rounded-md bg-soft text-ink"
                >
                  {o.symbol}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                  <span className="t-row text-ink">{t(o.label)}</span>
                  <span className="t-small text-muted">{t(o.desc)}</span>
                </span>
                <span aria-hidden="true" className="t-control shrink-0 text-ink">
                  {value === o.id ? "✓" : "→"}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {value !== "ALL" && (
          <button
            type="button"
            onClick={() => choose("ALL")}
            className="t-control min-h-11 rounded-[10px] bg-soft p-3 text-ink"
          >
            {t("filter.clear")}
          </button>
        )}
      </Sheet>
    </>
  );
}
