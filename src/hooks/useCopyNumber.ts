"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

export type CopyState = "idle" | "copied" | "failed";

/** How long the "Copied" confirmation stays visible (must be at least 2 s). */
export const COPIED_MS = 2500;

export interface UseCopyNumberResult {
  state: CopyState;
  /** Copy the phone number to the clipboard; falls back to manual copy. */
  copy: () => void;
  /** Return to the idle state (for example when a dialog closes). */
  reset: () => void;
  /** Attach to the element showing the number so it is selected on failure. */
  manualRef: RefObject<HTMLParagraphElement | null>;
}

/**
 * Clipboard copy with a "copied" state shown for COPIED_MS and a manual-copy
 * fallback: on failure the number's text is selected so the user can copy it.
 * Requirements: 28.5, 28.6, 34.5
 */
export function useCopyNumber(phone: string): UseCopyNumberResult {
  const [state, setState] = useState<CopyState>("idle");
  const manualRef = useRef<HTMLParagraphElement | null>(null);

  const reset = useCallback(() => setState("idle"), []);

  // Clear the "copied" label after the display period.
  useEffect(() => {
    if (state !== "copied") return;
    const id = window.setTimeout(() => setState("idle"), COPIED_MS);
    return () => window.clearTimeout(id);
  }, [state]);

  // Select the number so the user can copy it manually after a failure.
  useEffect(() => {
    if (state !== "failed") return;
    const node = manualRef.current;
    const selection = window.getSelection();
    if (!node || !selection) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
  }, [state]);

  const copy = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      setState("failed");
      return;
    }
    navigator.clipboard.writeText(phone).then(
      () => setState("copied"),
      () => setState("failed"),
    );
  }, [phone]);

  return { state, copy, reset, manualRef };
}
