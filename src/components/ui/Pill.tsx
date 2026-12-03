import type { ReactNode } from "react";

export type PillTone = "soft" | "muted" | "hero";

const TONES: Record<PillTone, string> = {
  soft: "bg-soft text-ink rounded-md",
  muted: "bg-soft text-muted rounded-md",
  hero: "bg-hero-strong text-hero-ink rounded-[5px]",
};

/**
 * Status and label pill. Status is always written as words (and a leading
 * symbol where the design has one), never color alone.
 */
export function Pill({ children, tone = "soft" }: { children: ReactNode; tone?: PillTone }) {
  return (
    <span
      className={`t-label inline-flex shrink-0 items-center whitespace-nowrap px-[7px] py-[5px] ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
