"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/hooks/useLanguage";
import type { FeederView, PowerFilter } from "@/lib/feeder-view";
import type { TranslationKey } from "@/lib/translate";

const OPTIONS: ReadonlyArray<{ id: PowerFilter; label: TranslationKey }> = [
  { id: "ALL", label: "filter.allStatuses" },
  { id: "ON", label: "filter.on" },
  { id: "CUT", label: "filter.cut" },
  { id: "UPCOMING", label: "filter.upcoming" },
  { id: "OFF", label: "filter.off" },
];

const ROW = "t-control flex min-h-11 w-full items-center justify-between gap-3 rounded-[10px] border px-[11px] py-2.5 text-left text-ink";

/**
 * "Filter by power status" button and dialog (mobile). The dialog lists the
 * statuses and, under them, the followed feeders that match the chosen one.
 */
export function PowerFilterControl({
  value,
  onChange,
  matches,
}: {
  value: PowerFilter;
  onChange: (next: PowerFilter) => void;
  /** Followed feeders matching the current filter. */
  matches: readonly FeederView[];
}) {
  const { lang, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="t-control inline-flex min-h-11 items-center rounded-[9px] border border-line bg-panel p-[9px] text-left whitespace-nowrap text-ink"
      >
        {value === "ALL"
          ? t("filter.trigger")
          : t("filter.labelValue", { value: t(OPTIONS.find((o) => o.id === value)?.label ?? "filter.allStatuses") })}
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t("filter.title")}
        returnFocusRef={buttonRef}
      >
        <p className="t-small text-muted">{t("filter.explore")}</p>
        <p className="t-row text-ink">{t("filter.statusHeading")}</p>
        <ul className="flex flex-col gap-2">
          {OPTIONS.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                aria-pressed={value === o.id}
                onClick={() => onChange(o.id)}
                className={`${ROW} bg-panel ${value === o.id ? "border-ink" : "border-line"}`}
              >
                <span>{t(o.label)}</span>
                <span aria-hidden="true">{value === o.id ? "✓" : ""}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="t-row text-ink">{t("filter.resultsHeading")}</p>
        {matches.length === 0 ? (
          <p className="t-small text-muted">{t("filter.noResults")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {matches.map((v) => (
              <li key={v.feeder.id}>
                <Link
                  href={`/feeders/${encodeURIComponent(v.feeder.id)}`}
                  className={`${ROW} border-line bg-soft`}
                >
                  <span className="min-w-0 break-words">{v.feeder.name[lang]}</span>
                  <span aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick={() => setOpen(false)} className={`${ROW} justify-center border-line bg-panel`}>
          {t("common.close")}
        </button>
      </Sheet>
    </>
  );
}
