"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useCopyNumber } from "@/hooks/useCopyNumber";
import { useLanguage } from "@/hooks/useLanguage";
import { useModalA11y } from "@/hooks/useModalA11y";
import { buildTelHref } from "@/lib/tel";

export interface ContactSheetProps {
  open: boolean;
  onClose: () => void;
  /** Assigned lineman name. */
  name: string;
  /** Assigned lineman phone number. */
  phone: string;
}

/**
 * Contact sheet: modal dialog rendered in a portal. Bottom sheet on mobile,
 * centered dialog on lg+. Traps focus, closes on Escape, backdrop tap or the
 * close button, and restores focus to the previously focused trigger.
 * Requirements: 9.6, 9.7, 28.2-28.11
 */
export function ContactSheet({ open, onClose, name, phone }: ContactSheetProps) {
  const { t } = useLanguage();
  const dialogRef = useRef<HTMLDivElement>(null);
  const { state: copyState, copy: onCopy, reset, manualRef } = useCopyNumber(phone);

  useModalA11y({ open, onClose, containerRef: dialogRef });

  // Reset the copy status when the sheet closes.
  useEffect(() => {
    if (!open) return;
    return reset;
  }, [open, reset]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-(--z-sheet) flex items-end justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:items-center">
      <div
        className="absolute inset-0 bg-black/60"
        data-testid="contact-backdrop"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-sheet-title"
        className="relative z-10 flex max-h-[calc(100dvh-2rem)] w-full min-w-0 max-w-[calc(100vw-2rem)] flex-col gap-4 overflow-y-auto break-words rounded-2xl border border-border bg-surface p-4 text-foreground lg:max-w-md"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="contact-sheet-title" className="text-xl font-bold">
            {t("contact.title")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 min-w-12 rounded-lg border border-border px-3 font-semibold"
          >
            {t("contact.close")}
          </button>
        </div>

        <dl className="space-y-3">
          <div>
            <dt className="text-sm text-muted">{t("contact.name")}</dt>
            <dd className="text-2xl font-bold">{name}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">{t("contact.phone")}</dt>
            <dd>
              <p
                ref={manualRef}
                className="select-all text-2xl font-bold tabular-nums"
                data-testid="contact-phone"
              >
                {phone}
              </p>
            </dd>
          </div>
        </dl>

        <div className="flex flex-col gap-3">
          <a
            href={buildTelHref(phone)}
            className="flex min-h-12 w-full items-center justify-center rounded-lg border border-foreground bg-primary px-4 text-lg font-bold text-on-primary"
          >
            {t("contact.call")}
          </a>
          <button
            type="button"
            onClick={onCopy}
            className="min-h-12 w-full rounded-lg border border-foreground px-4 text-lg font-semibold text-foreground"
          >
            {copyState === "copied" ? t("contact.copied") : t("contact.copy")}
          </button>
          <p role="status" aria-live="polite" className="min-h-6 text-base text-muted">
            {copyState === "copied" && t("contact.copied")}
            {copyState === "failed" && t("contact.copyManual")}
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
