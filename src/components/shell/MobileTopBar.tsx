"use client";

import { usePathname } from "next/navigation";
import { NotificationBell } from "@/components/NotificationBell";
import { useLanguage } from "@/hooks/useLanguage";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { getSubstation } from "@/lib/seed";
import type { TranslationKey } from "@/lib/translate";
import { isActivePath } from "./nav-items";

const PAGE_TITLES: ReadonlyArray<{ href: string; titleKey: TranslationKey }> = [
  { href: "/map", titleKey: "page.map.title" },
  { href: "/operator", titleKey: "page.operator.title" },
  { href: "/settings", titleKey: "page.settings.title" },
];

/** Title key for a pathname; unknown paths fall back to Overview. */
function titleKeyFor(pathname: string): TranslationKey {
  const match = PAGE_TITLES.find(({ href }) => isActivePath(pathname, href));
  return match ? match.titleKey : "page.overview.title";
}

/** Fixed 56px top bar for screens narrower than md. */
export function MobileTopBar() {
  const { t, lang } = useLanguage();
  const pathname = usePathname();
  const substationName = getSubstation(useSelectedSubstationId())?.name[lang] ?? t("shell.substation");
  return (
    <header className="fixed inset-x-0 top-0 z-(--z-chrome) flex h-14 items-center justify-between gap-2 border-b border-border bg-surface px-5 md:hidden">
      <div className="min-w-0">
        <h1 className="truncate text-base font-semibold leading-6 text-foreground">
          {t(titleKeyFor(pathname))}
        </h1>
        <p className="truncate text-sm leading-5 text-muted">{substationName}</p>
      </div>
      <NotificationBell />
    </header>
  );
}
