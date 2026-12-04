import type { ReactNode } from "react";
import { ChevronDownIcon } from "@/components/icons/mono";

/** A bordered section that opens and closes. The whole header row is the click target. */
export function Collapsible({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="rounded-xl border border-line bg-panel">
      <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-3 select-none hover:bg-soft md:px-5">
        <span className="t-section min-w-0 break-words text-ink">{title}</span>
        <span className="disclosure-chevron flex h-8 w-8 shrink-0 items-center justify-center text-ink" aria-hidden="true">
          <ChevronDownIcon />
        </span>
      </summary>
      <div className="px-4 pb-4 md:px-5 md:pb-5">{children}</div>
    </details>
  );
}
