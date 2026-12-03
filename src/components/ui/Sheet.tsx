"use client";

import { useId, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/hooks/useLanguage";
import { useModalA11y } from "@/hooks/useModalA11y";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Small uppercase label above the title. */
  eyebrow?: string;
  /** Shows an "x" close button in the header (used by the filter dialog). */
  closeButton?: boolean;
  returnFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/**
 * Modal dialog from the Figma sheets: hairline-bordered panel, 30px title,
 * stacked full-width actions. A bottom sheet below md, a centered dialog from
 * md. Fits the viewport and scrolls inside. Traps focus, closes on Escape or a
 * tap outside.
 */
export function Sheet({ open, onClose, title, eyebrow, closeButton, returnFocusRef, children }: SheetProps) {
  const { t } = useLanguage();
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useModalA11y({ open, onClose, containerRef: dialogRef, returnFocusRef });

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-(--z-sheet) flex items-end justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:items-center">
      <div className="absolute inset-0 bg-scrim" aria-hidden="true" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100vw-2rem)] min-w-0 flex-col gap-2.5 overflow-y-auto rounded-[10px] border border-line bg-panel p-[18px] md:max-w-[424px] md:gap-4 md:rounded-[14px] md:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-[5px]">
            {eyebrow !== undefined && <p className="t-label text-muted">{eyebrow}</p>}
            <h2 id={titleId} className="min-w-0 break-words text-[30px] leading-9 font-bold tracking-[-0.04em] text-ink">
              {title}
            </h2>
          </div>
          {closeButton === true && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t("common.close")}
              className="t-control flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-panel px-3.5 py-2.5 text-ink"
            >
              ×
            </button>
          )}
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
