"use client";

import { useRef, type KeyboardEvent } from "react";

export interface SegmentedOption<V extends string> {
  value: V;
  /** Already-translated, user-visible label. */
  label: string;
  testId?: string;
}

export interface SegmentedControlProps<V extends string> {
  options: readonly SegmentedOption<V>[];
  value: V;
  onChange: (value: V) => void;
  /** Id of the element labelling the group. Provide this or `ariaLabel`. */
  labelledBy?: string;
  ariaLabel?: string;
  className?: string;
}

function CheckMark() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      width={18}
      height={18}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/**
 * Segmented radio group. The selected segment is marked by inverted colors
 * and a check icon, so selection never relies on color alone.
 * Roving tabindex; arrow keys, Home and End move focus and select.
 */
export function SegmentedControl<V extends string>({
  options,
  value,
  onChange,
  labelledBy,
  ariaLabel,
  className = "",
}: SegmentedControlProps<V>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function select(index: number) {
    onChange(options[index].value);
    refs.current[index]?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = options.length - 1;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = index === last ? 0 : index + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = index === 0 ? last : index - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    if (next !== null) {
      e.preventDefault();
      select(next);
    }
  }

  const hasChecked = options.some((o) => o.value === value);

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : ariaLabel}
      className={`flex w-full gap-1 rounded-lg border border-border bg-surface-2 p-1 ${className}`}
    >
      {options.map((opt, i) => {
        const checked = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked || (!hasChecked && i === 0) ? 0 : -1}
            data-testid={opt.testId}
            onClick={() => select(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`flex min-h-12 min-w-11 flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1 text-center text-[15px] font-semibold leading-tight sm:gap-2 sm:px-4 sm:text-base tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${
              checked
                ? "bg-primary text-on-primary"
                : "bg-transparent text-muted hover:bg-surface hover:text-foreground"
            }`}
          >
            {checked ? <CheckMark /> : null}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
