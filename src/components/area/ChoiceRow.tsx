"use client";

/** A full-width choice row: label, helper line and a check / plus marker. */
export function ChoiceRow({
  title,
  subtitle,
  selected,
  onClick,
  lang,
  titleClass = "t-row",
  ariaLabel,
}: {
  title: string;
  subtitle: string;
  selected: boolean;
  onClick: () => void;
  lang?: string;
  titleClass?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      aria-label={ariaLabel}
      className={`flex min-h-[58px] w-full min-w-0 items-center gap-3 rounded-[10px] bg-soft px-3 py-2.5 text-left ${
        selected ? "outline outline-1 -outline-offset-1 outline-ink" : ""
      }`}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <span lang={lang} className={`${titleClass} break-words text-ink`}>
          {title}
        </span>
        <span className="t-small break-words text-muted">{subtitle}</span>
      </span>
      <span
        aria-hidden="true"
        className={`t-label shrink-0 rounded-md px-[7px] py-[5px] ${selected ? "bg-ink text-on-ink" : "bg-panel text-muted"}`}
      >
        {selected ? "\u2713" : "+"}
      </span>
    </button>
  );
}
