"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/hooks/useLanguage";
import { NAV_ITEMS, isActivePath } from "./nav-items";

/** Five-tab bar fixed to the bottom on screens narrower than lg. */
export function BottomBar() {
  const { t } = useLanguage();
  const pathname = usePathname();
  return (
    <nav
      aria-label={t("nav.bottom.label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid h-[68px] grid-cols-5">
        {NAV_ITEMS.map(({ href, labelKey, Icon }) => {
          const active = isActivePath(pathname, href);
          return (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full min-h-12 min-w-12 flex-col items-center justify-center gap-0.5 px-0.5 text-center text-xs font-bold leading-tight ${
                  active ? "bg-accent text-on-accent" : "text-foreground"
                }`}
              >
                <Icon size={24} />
                <span className="line-clamp-2 max-w-full break-words">{t(labelKey)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
