import type { ComponentType } from "react";
import {
  CalendarIcon,
  HomeIcon,
  LinemanIcon,
  ListIcon,
  SettingsIcon,
  StarIcon,
  type IconProps,
} from "@/components/icons";
import type { TranslationKey } from "@/lib/translate";

export interface NavItem {
  href: string;
  labelKey: TranslationKey;
  Icon: ComponentType<IconProps>;
}

/** The five farmer entries, shared by the rail and the bottom bar. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", labelKey: "nav.dashboard", Icon: HomeIcon },
  { href: "/feeders", labelKey: "nav.allFeeders", Icon: ListIcon },
  { href: "/my-feeders", labelKey: "nav.myFeeders", Icon: StarIcon },
  { href: "/fairness", labelKey: "nav.fairness", Icon: CalendarIcon },
  { href: "/settings", labelKey: "nav.settings", Icon: SettingsIcon },
];

/** Separate from the five entries above. */
export const OPERATOR_ITEM: NavItem = {
  href: "/operator",
  labelKey: "nav.operator",
  Icon: LinemanIcon,
};

/** The Dashboard route matches exactly; every other entry matches its subtree. */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Height of the mobile bottom bar in px (safe-area inset is added on top). */
export const BOTTOM_BAR_HEIGHT_PX = 68;
/** Width of the lg+ rail in px. */
export const RAIL_WIDTH_PX = 88;
