"use client";

import type { ReactNode } from "react";

/**
 * Square 44px icon button with a visible tooltip on hover and an accessible name.
 * When unavailable it fades and ignores the pointer, but keeps its place so the bar does not jump.
 */
export function IconButton({
  label,
  onClick,
  disabled = false,
  children,
  tone = "outline",
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  tone?: "outline" | "ink";
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${
        tone === "ink" ? "bg-ink text-on-ink" : "border border-line bg-panel text-ink"
      } ${disabled ? "pointer-events-none opacity-40" : ""}`}
    >
      {children}
    </button>
  );
}
