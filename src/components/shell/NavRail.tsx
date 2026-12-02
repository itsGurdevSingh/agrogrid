"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FeederIcon } from "@/components/icons";
import { useLanguage } from "@/hooks/useLanguage";
import { NAV_ITEMS, OPERATOR_ITEM, isActivePath, type NavItem } from "./nav-items";

function RailLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const { t } = useLanguage();
  const active = isActivePath(pathname, item.href);
  const { Icon } = item;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-12 w-full flex-col items-center justify-center gap-1 rounded-lg border-2 px-1 py-2 text-center text-xs font-bold leading-tight ${
        active
          ? "border-accent bg-accent text-on-accent"
          : "border-transparent text-foreground hover:border-border"
      }`}
    >
      <Icon size={26} />
      <span className="max-w-full break-words">{t(item.labelKey)}</span>
    </Link>
  );
}

/** Compact left rail, shown at lg and wider. */
export function NavRail() {
  const { t } = useLanguage();
  const pathname = usePathname();
  return (
    <nav
      aria-label={t("nav.rail.label")}
      className="fixed inset-y-0 left-0 z-30 hidden w-[88px] flex-col items-center gap-2 border-r-2 border-border bg-surface px-2 py-3 lg:flex"
    >
      <div
        aria-hidden="true"
        className="mb-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent text-on-accent"
      >
        <FeederIcon size={28} />
      </div>
      <ul className="flex w-full flex-1 flex-col gap-1">
        {NAV_ITEMS.map((item) => (
          <li key={item.href}>
            <RailLink item={item} pathname={pathname} />
          </li>
        ))}
      </ul>
      <div className="w-full border-t-2 border-border pt-2">
        <RailLink item={OPERATOR_ITEM} pathname={pathname} />
      </div>
    </nav>
  );
}
