"use client";

import { useEffect, useRef, type RefObject } from "react";

export interface UseModalA11yOptions {
  open: boolean;
  onClose: () => void;
  /** The dialog panel. Tab is trapped inside it; taps outside it close. */
  containerRef: RefObject<HTMLElement | null>;
  /**
   * Element to focus again on close. When omitted or empty, the element that
   * was focused when the modal opened is used.
   */
  returnFocusRef?: RefObject<HTMLElement | null>;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Open modals, last is topmost. Only the topmost one reacts to keys and taps. */
const openStack: symbol[] = [];

/**
 * Shared modal accessibility behavior: moves focus in, traps Tab, closes on
 * Escape or a tap outside the container, locks body scroll, and returns focus
 * on close.
 * Requirements: 28.8, 28.9, 34.7, 34.8
 */
export function useModalA11y({
  open,
  onClose,
  containerRef,
  returnFocusRef,
}: UseModalA11yOptions): void {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const id = Symbol("modal");
    openStack.push(id);
    const isTop = () => openStack[openStack.length - 1] === id;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const returnTarget = returnFocusRef?.current ?? previouslyFocused;
    // A dialog can mark where focus should start (for example its main action) with data-autofocus.
    const preferred = containerRef.current?.querySelector<HTMLElement>("[data-autofocus]:not(:disabled)");
    const firstFocusable = preferred ?? containerRef.current?.querySelector<HTMLElement>(FOCUSABLE);
    firstFocusable?.focus();

    const body = document.body;
    const previousOverflow = body.style.overflow;
    body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (!isTop()) return;
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const root = containerRef.current;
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
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!isTop()) return;
      const root = containerRef.current;
      const target = event.target;
      if (!root || !(target instanceof Node) || root.contains(target)) return;
      // Taps inside another dialog (for example one stacked above) are not outside taps.
      if (target instanceof Element && target.closest('[role="dialog"]')) return;
      onCloseRef.current();
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      const index = openStack.indexOf(id);
      if (index !== -1) openStack.splice(index, 1);
      body.style.overflow = previousOverflow;
      if (returnTarget && returnTarget.isConnected) returnTarget.focus();
    };
  }, [open, containerRef, returnFocusRef]);
}
