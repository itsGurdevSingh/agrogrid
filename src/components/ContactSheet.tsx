"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/hooks/useLanguage";
import { buildTelHref } from "@/lib/tel";

export interface ContactSheetProps {
  open: boolean;
  onClose: () => void;
  /** Assigned lineman name. */
  name: string;
  /** Assigned lineman phone number. */
  phone: string;
}

type CopyState = "idle" | "copied" | "failed";

/** How long the "Copied" confirmation stays visible (must be at least 2 s). */
const COPIED_MS = 2500;

const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Contact sheet: modal dialog rendered in a portal. Bottom sheet on mobile,
 * centered dialog on lg+. Traps focus, closes on Escape, backdrop tap or the
 * close button, and restores focus to the previously focused trigger.
 * Requirements: 9.6, 9.7, 28.2-28.11
 */
export function ContactSheet({ open, onClose, name, phone }: ContactSheetProps) {
  const { t } = useLanguage();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const phoneRef = useRef<HTMLParagraphElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const [copyState, setCopyState] = useState<CopyState>("idle");

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Remember the trigger, move focus into the dialog, restore on close.
  useEffect(() => {
    if (!open) return;
    triggerRef.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => {
      const trigger = triggerRef.current;
      triggerRef.current = null;
      setCopyState("idle");
      if (trigger && trigger.isConnected) trigger.focus();
    };
  }, [open]);

  // Clear the "Copied" label after the display period.
  useEffect(() => {
    if (copyState !== "copied") return;
    const id = window.setTimeout(() => setCopyState("idle"), COPIED_MS);
    return () => window.clearTimeout(id);
  }, [copyState]);

  // Select the number so the user can copy it manually after a failure.
  useEffect(() => {
    if (copyState !== "failed") return;
    const node = phoneRef.current;
    const selection = window.getSelection();
    if (!node || !selection) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
  }, [copyState]);

  const onKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onCloseRef.current();
      return;
    }
    if (event.key !== "Tab") return;
    const root = dialogRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !root.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !root.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }, []);

  const onCopy = () => {
    const write = navigator.clipboard?.writeText;
    if (!write) {
      setCopyState("failed");
      return;
    }
    navigator.clipboard.writeText(phone).then(
      () => setCopyState("copied"),
      () => setCopyState("failed"),
    );
  };

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center lg:items-center"
      onKeyDown={onKeyDown}
    >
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
        className="relative z-10 flex max-h-[90vh] w-full flex-col gap-4 overflow-y-auto rounded-t-2xl border-2 border-border bg-surface p-4 text-foreground shadow-lg lg:max-w-md lg:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="contact-sheet-title" className="text-xl font-bold">
            {t("contact.title")}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="min-h-12 min-w-12 rounded-lg border-2 border-border px-3 font-semibold"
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
                ref={phoneRef}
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
            className="flex min-h-12 w-full items-center justify-center rounded-lg border-2 border-accent bg-accent px-4 text-lg font-bold text-background"
          >
            {t("contact.call")}
          </a>
          <button
            type="button"
            onClick={onCopy}
            className="min-h-12 w-full rounded-lg border-2 border-accent px-4 text-lg font-semibold text-accent"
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
