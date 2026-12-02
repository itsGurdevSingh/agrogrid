"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/hooks/useLanguage";
import { NAV_ITEMS, isActivePath } from "./nav-items";

/** Four-entry bar fixed to the bottom on screens narrower than md. */
export function BottomBar() {
  const { t } = useLanguage();
  const pathname = usePathname();
  return (
    <nav
      aria-label={t("nav.bottom.label")}
      className="fixed inset-x-0 bottom-0 z-(--z-chrome) border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid h-16 grid-cols-4">
        {NAV_ITEMS.map(({ href, labelKey, shortLabelKey, Icon }) => {
          const active = isActivePath(pathname, href);
          return (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full min-h-12 min-w-12 flex-col items-center justify-center gap-1 px-0.5 text-center text-xs font-semibold leading-tight ${
                  active ? "bg-surface-2 text-foreground" : "text-muted"
                }`}
              >
                <Icon size={24} />
                <span className="max-w-full truncate">{t(shortLabelKey ?? labelKey)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
