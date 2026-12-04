"use client";

import { CheckSmallIcon } from "@/components/icons/mono";

/** A full-width choice row: label, helper line and a radio circle. */
export function ChoiceRow({
  title,
  subtitle,
  selected,
  onClick,
  lang,
  titleClass = "t-row",
  ariaLabel,
  badge,
}: {
  title: string;
  subtitle: string;
  selected: boolean;
  onClick: () => void;
  lang?: string;
  titleClass?: string;
  ariaLabel?: string;
  /** Small tag next to the title, for example "Nearest". */
  badge?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      aria-label={ariaLabel}
      className={`flex min-h-[58px] w-full min-w-0 items-center gap-3 rounded-[10px] border px-3 py-2.5 text-left ${
        selected ? "border-ink bg-panel" : "border-transparent bg-soft hover:border-line"
      }`}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          <span lang={lang} className={`${titleClass} break-words text-ink`}>
            {title}
          </span>
          {badge !== undefined && <span className="t-label rounded-md bg-ink px-[7px] py-[3px] text-on-ink">{badge}</span>}
        </span>
        <span className="t-small break-words text-muted">{subtitle}</span>
      </span>
      {/* A radio circle: empty ring, or filled with a check when chosen. */}
      <span
        aria-hidden="true"
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${selected ? "border-ink bg-ink text-on-ink" : "border-line bg-panel"}`}
      >
        {selected && <CheckSmallIcon size={14} />}
      </span>
    </button>
  );
}
