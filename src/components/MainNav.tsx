"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/hooks/useLanguage";
import type { TranslationKey } from "@/lib/translate";

const ITEMS: ReadonlyArray<{ href: string; labelKey: TranslationKey }> = [
  { href: "/feeders", labelKey: "nav.allFeeders" },
  { href: "/my-feeders", labelKey: "nav.myFeeders" },
  { href: "/fairness", labelKey: "nav.fairness" },
];

/** Navigation between the three farmer screens. Wraps instead of scrolling at 360px. */
export function MainNav() {
  const { t } = useLanguage();
  const pathname = usePathname();
  return (
    <nav aria-label={t("nav.label")} className="mx-auto w-full max-w-5xl px-4 pb-3">
      <ul className="flex flex-wrap gap-2">
        {ITEMS.map(({ href, labelKey }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="min-w-0 flex-1 basis-28">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 w-full items-center justify-center rounded-lg border-2 px-2 py-1 text-center text-base font-bold leading-tight ${
                  active
                    ? "border-accent bg-accent text-background"
                    : "border-border bg-surface text-foreground"
                }`}
              >
                {t(labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
