"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CheckSmallIcon, ChevronDownIcon, CloseSmallIcon } from "@/components/icons/mono";
import { useLanguage } from "@/hooks/useLanguage";
import type { PowerFilter } from "@/lib/feeder-view";
import type { TranslationKey } from "@/lib/translate";

const OPTIONS: ReadonlyArray<{ id: PowerFilter; label: TranslationKey }> = [
  { id: "ALL", label: "filter.allStatuses" },
  { id: "ON", label: "filter.on" },
  { id: "CUT", label: "filter.cut" },
  { id: "FAULT", label: "filter.fault" },
  { id: "UPCOMING", label: "filter.upcoming" },
  { id: "OFF", label: "filter.off" },
];

/**
 * Power status dropdown. The button shows the chosen status; it opens a menu
 * right under it (same on mobile and desktop) with a title, a close button and
 * the five statuses. Escape, a tap outside or the close button dismiss it, and
 * arrow keys move through the options.
 */
export function PowerFilterControl({
  value,
  onChange,
}: {
  value: PowerFilter;
  onChange: (next: PowerFilter) => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();
  const currentLabel = t(OPTIONS.find((o) => o.id === value)?.label ?? "filter.allStatuses");

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  };

  // Focus the chosen option on open; close on outside tap.
  useEffect(() => {
    if (!open) return;
    const index = Math.max(0, OPTIONS.findIndex((o) => o.id === value));
    itemRefs.current[index]?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current !== null && event.target instanceof Node && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, value]);

  const onMenuKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = itemRefs.current.filter((x): x is HTMLButtonElement => x !== null);
    const at = items.findIndex((x) => x === document.activeElement);
    const next = event.key === "ArrowDown" ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
    items[next]?.focus();
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${t("filter.menuTitle")}: ${currentLabel}`}
        className="t-control inline-flex h-11 min-w-[152px] items-center justify-between gap-3 rounded border border-line bg-panel px-[11px] text-left whitespace-nowrap text-ink"
      >
        <span>{currentLabel}</span>
        <ChevronDownIcon />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={t("filter.menuTitle")}
          onKeyDown={onMenuKeyDown}
          className="absolute top-full left-0 z-(--z-drawer) mt-2 flex w-[264px] max-w-[calc(100vw-2.5rem)] flex-col rounded-lg border border-line bg-panel p-2"
        >
          <div className="flex h-11 items-center justify-between pr-0.5 pl-2.5">
            <p className="t-row text-ink">{t("filter.menuTitle")}</p>
            <button
              type="button"
              onClick={() => close(true)}
              aria-label={t("filter.menuClose")}
              className="flex size-11 items-center justify-center rounded-[10px] text-ink"
            >
              <CloseSmallIcon />
            </button>
          </div>
          <div role="separator" className="h-px w-full bg-line" />
          {OPTIONS.map((o, i) => (
            <button
              key={o.id}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              type="button"
              role="menuitemradio"
              aria-checked={value === o.id}
              onClick={() => {
                onChange(o.id);
                close(true);
              }}
              className="t-control flex h-11 w-full items-center justify-between gap-3 rounded px-2.5 text-left whitespace-nowrap text-ink hover:bg-soft focus-visible:bg-soft"
            >
              <span>{t(o.label)}</span>
              {value === o.id && <CheckSmallIcon />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

