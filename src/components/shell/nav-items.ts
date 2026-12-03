import type { ComponentType } from "react";
import { FaultIcon, GridIcon, HelpIcon, HomeIcon, SettingsIcon, type MonoIconProps } from "@/components/icons/mono";
import type { TranslationKey } from "@/lib/translate";

export interface NavItem {
  href: string;
  labelKey: TranslationKey;
  Icon: ComponentType<MonoIconProps>;
  /** Paths that also mark this item as active. */
  alsoActiveFor?: readonly string[];
}

/** The four main entries, shared by the nav rail and the bottom bar. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", labelKey: "nav.home", Icon: HomeIcon },
  { href: "/feeders", labelKey: "nav.feeders", Icon: GridIcon, alsoActiveFor: ["/schedule"] },
  {
    href: "/faults",
    labelKey: "nav.faults",
    Icon: FaultIcon,
    alsoActiveFor: ["/alerts", "/report", "/reports"],
  },
  { href: "/settings", labelKey: "nav.settings", Icon: SettingsIcon },
];

/** Secondary entry, shown only in the desktop rail (mobile reaches it from Settings). */
export const HELP_ITEM: NavItem = { href: "/help", labelKey: "nav.help", Icon: HelpIcon };

function matches(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Home matches exactly; every other entry matches its subtree and aliases. */
export function isActivePath(pathname: string, item: NavItem | string): boolean {
  if (typeof item === "string") return matches(pathname, item);
  if (matches(pathname, item.href)) return true;
  return (item.alsoActiveFor ?? []).some((p) => matches(pathname, p));
}

/** Label key for the breadcrumb ("AgroGrid / Feeders") of a path. */
export function sectionKeyFor(pathname: string): TranslationKey {
  if (pathname === "/help" || pathname.startsWith("/help/")) return "nav.help";
  const item = NAV_ITEMS.find((i) => isActivePath(pathname, i));
  return item?.labelKey ?? "nav.home";
}

/** Width of the md+ nav rail in px. */
export const RAIL_WIDTH_PX = 216;
/** Height of the mobile bottom bar in px (before the safe-area inset). */
export const BOTTOM_BAR_HEIGHT_PX = 64;
