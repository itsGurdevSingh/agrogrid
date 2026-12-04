import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

/**
 * Button variants from the AgroGrid Mono design system.
 * - primary: ink fill, 48px, 8px radius (the one main action on a screen)
 * - outline: hairline border on the panel color, 48px, 8px radius
 * - soft: soft fill, 44px, 10px radius (secondary actions such as Call)
 * - ghost: text only, 48px (links like "Browse nearby feeders →")
 * - panel: bordered 10px-radius button used on the feeder detail cards
 * - hero: text-only link on the dark live-power card
 */
export type ButtonVariant = "primary" | "outline" | "soft" | "ghost" | "panel" | "hero";

/** Disabled controls fade and stop reacting, but keep the normal cursor. */
const BASE =
  "inline-flex items-center gap-2 text-left t-control disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45";

/** Each variant has a hover tone; the press shrink comes from globals.css. */
const VARIANTS: Record<ButtonVariant, string> = {
  primary: "min-h-12 justify-center rounded-lg bg-ink px-4 py-3 text-on-ink hover:opacity-90",
  outline: "min-h-12 justify-center rounded-lg border border-line bg-panel px-4 py-3 text-ink hover:border-ink hover:bg-soft",
  soft: "min-h-11 justify-center rounded-[10px] bg-soft p-3 text-ink hover:bg-line",
  ghost: "min-h-12 rounded-lg px-3.5 py-3 text-ink hover:bg-soft",
  panel: "min-h-11 rounded-[10px] border border-line bg-panel px-3 py-2.5 text-ink hover:border-ink",
  hero: "min-h-11 rounded-lg text-hero-ink hover:opacity-80",
};

export function buttonClass(variant: ButtonVariant, extra = ""): string {
  return `${BASE} ${VARIANTS[variant]} ${extra}`.trim();
}

interface CommonProps {
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
}

type ButtonProps = CommonProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    /** Shows a spinner and blocks repeat clicks while an action is running. */
    loading?: boolean;
    /** Text shown while loading, for example "Saving...". Defaults to the normal label. */
    loadingText?: string;
  };

export function Button({ variant = "primary", className = "", children, type, loading = false, loadingText, disabled, ...rest }: ButtonProps) {
  return (
    <button
      type={type ?? "button"}
      className={buttonClass(variant, className)}
      disabled={disabled === true || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <span className="spinner shrink-0" aria-hidden="true" />}
      {loading && loadingText !== undefined ? loadingText : children}
    </button>
  );
}

type LinkButtonProps = CommonProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string };

/** Anchor styled as a button. Uses next/link for in-app routes. */
export function LinkButton({ variant = "primary", className = "", children, href, ...rest }: LinkButtonProps) {
  return (
    <Link href={href} className={buttonClass(variant, className)} {...rest}>
      {children}
    </Link>
  );
}

interface ChipProps {
  active: boolean;
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  className?: string;
}

/**
 * Two-state navigation chip ("My feeders" / "Find feeders", "Faults" /
 * "Alerts"). The active chip is an ink-filled 48px button; the inactive one is
 * a soft 44px link.
 */
export function Chip({ active, children, href, onClick, className = "" }: ChipProps) {
  const cls = active
    ? "min-h-12 rounded-lg bg-ink p-3 text-on-ink"
    : "min-h-11 rounded-[10px] bg-soft p-3 text-ink hover:bg-line";
  const full = `inline-flex items-center t-control whitespace-nowrap ${cls} ${className}`.trim();
  if (href !== undefined) {
    return (
      <Link href={href} aria-current={active ? "page" : undefined} className={full}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={full}>
      {children}
    </button>
  );
}
