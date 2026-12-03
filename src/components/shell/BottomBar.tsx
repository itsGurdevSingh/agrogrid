"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/hooks/useLanguage";
import { NAV_ITEMS, isActivePath } from "./nav-items";

/** Mobile bottom navigation: four 20px icons with 12px labels. */
export function BottomBar() {
  const { t } = useLanguage();
  const pathname = usePathname();
  return (
    <nav
      aria-label={t("nav.mobile")}
      className="fixed inset-x-0 bottom-0 z-(--z-chrome) flex items-center gap-1 border-t border-line bg-panel px-2.5 pt-[7px] pb-[calc(10px+env(safe-area-inset-bottom))] md:hidden"
    >
      {NAV_ITEMS.map((item) => {
        const active = isActivePath(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-12 min-w-0 flex-1 flex-col items-center gap-[3px] rounded-[9px] px-px py-[7px] ${
              active ? "bg-soft text-ink" : "text-muted"
            }`}
          >
            <item.Icon size={20} />
            <span className="t-label max-w-full truncate">{t(item.labelKey)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
