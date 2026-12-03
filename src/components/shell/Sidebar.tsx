"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BoltIcon } from "@/components/icons/mono";
import { useLanguage } from "@/hooks/useLanguage";
import { HELP_ITEM, NAV_ITEMS, RAIL_WIDTH_PX, isActivePath, type NavItem } from "./nav-items";

/** The AgroGrid logo mark and word. */
export function Brand() {
  const { t } = useLanguage();
  return (
    <Link href="/" className="flex items-center gap-[9px]" aria-label={t("app.name")}>
      <span className="flex items-center rounded-lg bg-hero p-1.5 text-hero-ink">
        <BoltIcon />
      </span>
      <span className="t-section whitespace-nowrap text-ink">{t("app.name")}</span>
    </Link>
  );
}

function RailLink({ item, active, compact }: { item: NavItem; active: boolean; compact?: boolean }) {
  const { t } = useLanguage();
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-[11px] rounded-[10px] text-ink ${
        compact ? "p-[11px]" : "px-[11px] py-3"
      } ${active ? "bg-soft" : ""}`}
    >
      <span className={active ? "text-ink" : "text-muted"}>
        <item.Icon />
      </span>
      <span
        className={`min-w-0 whitespace-nowrap ${
          compact ? "text-[13px] leading-4" : "text-[14px] leading-5"
        } ${active ? "font-semibold" : "font-medium"}`}
      >
        {t(item.labelKey)}
      </span>
    </Link>
  );
}

/** Fixed 216px navigation rail for md and wider screens. */
export function Sidebar() {
  const { t } = useLanguage();
  const pathname = usePathname();
  return (
    <aside
      style={{ width: RAIL_WIDTH_PX }}
      className="sticky top-0 hidden h-dvh shrink-0 flex-col gap-[18px] overflow-y-auto border-r border-line bg-panel px-5 py-7 md:flex"
    >
      <Brand />
      <nav aria-label={t("nav.mobile")} className="flex flex-col gap-1.5">
        <p className="t-label whitespace-nowrap text-muted">{t("nav.workspace")}</p>
        {NAV_ITEMS.map((item) => (
          <RailLink key={item.href} item={item} active={isActivePath(pathname, item)} />
        ))}
      </nav>
      <RailLink item={HELP_ITEM} active={isActivePath(pathname, HELP_ITEM)} compact />
    </aside>
  );
}

