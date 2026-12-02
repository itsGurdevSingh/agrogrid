"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FeederIcon } from "@/components/icons";
import { NotificationBell } from "@/components/NotificationBell";
import { useLanguage } from "@/hooks/useLanguage";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { getSubstation } from "@/lib/seed";
import { NAV_ITEMS, isActivePath } from "./nav-items";

/** Fixed 240px navigation for md and wider screens. */
export function Sidebar() {
  const { t, lang } = useLanguage();
  const pathname = usePathname();
  const substationName = getSubstation(useSelectedSubstationId())?.name[lang] ?? t("shell.substation");
  return (
    <aside className="fixed inset-y-0 left-0 z-(--z-chrome) hidden w-60 flex-col border-r border-border bg-surface md:flex">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-5">
        <div className="flex min-w-0 items-center gap-2">
          <FeederIcon size={24} />
          <span className="truncate text-base font-semibold text-foreground">{substationName}</span>
        </div>
        <NotificationBell />
      </div>
      <nav aria-label={t("nav.rail.label")} className="flex-1 overflow-y-auto py-3">
        <ul className="flex flex-col">
          {NAV_ITEMS.map(({ href, labelKey, Icon }) => {
            const active = isActivePath(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-12 items-center gap-3 border-l-2 px-5 text-[15px] font-semibold hover:bg-surface-2 ${
                    active
                      ? "border-foreground bg-surface-2 text-foreground"
                      : "border-transparent text-muted"
                  }`}
                >
                  <Icon size={24} />
                  <span className="truncate">{t(labelKey)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
