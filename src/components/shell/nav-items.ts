import type { ComponentType } from "react";
import {
  HomeIcon,
  LinemanIcon,
  MapPinIcon,
  SettingsIcon,
  type IconProps,
} from "@/components/icons";
import type { TranslationKey } from "@/lib/translate";

export interface NavItem {
  href: string;
  labelKey: TranslationKey;
  /** Shorter label for the narrow bottom bar. */
  shortLabelKey?: TranslationKey;
  Icon: ComponentType<IconProps>;
}

/** The four main entries, shared by the Sidebar and the bottom bar. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", labelKey: "nav.overview", Icon: HomeIcon },
  { href: "/map", labelKey: "nav.map", Icon: MapPinIcon },
  { href: "/operator", labelKey: "nav.operator", shortLabelKey: "nav.operator.short", Icon: LinemanIcon },
  { href: "/settings", labelKey: "nav.settings", Icon: SettingsIcon },
];

/** The Overview route matches exactly; every other entry matches its subtree. */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Width of the md+ Sidebar in px. */
export const SIDEBAR_WIDTH_PX = 240;
/** Height of the mobile top bar in px. */
export const TOP_BAR_HEIGHT_PX = 56;
/** Height of the mobile bottom bar in px. */
export const BOTTOM_BAR_HEIGHT_PX = 64;
