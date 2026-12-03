"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellIcon, PinIcon } from "@/components/icons/mono";
import { useAlerts } from "@/hooks/useAlerts";
import { useAreaLabel } from "@/hooks/useAreaLabel";
import { useLanguage } from "@/hooks/useLanguage";
import { Brand } from "./Sidebar";
import { sectionKeyFor } from "./nav-items";

function AreaChip({ short }: { short: boolean }) {
  const { t } = useLanguage();
  const place = useAreaLabel();
  const label = short ? place : t("shell.area", { place });
  return (
    <Link
      href="/setup?step=area"
      aria-label={`${t("shell.changeArea")}: ${t("shell.area", { place })}`}
      className="relative flex min-w-0 items-center gap-1.5 rounded-md bg-soft px-2 py-1.5 text-ink before:absolute before:inset-x-0 before:-inset-y-2 before:content-['']"
    >
      <span className="shrink-0">
        <PinIcon size={13} />
      </span>
      <span className="min-w-0 truncate text-xs leading-4 font-medium">{label}</span>
    </Link>
  );
}

function AlertsButton() {
  const { t } = useLanguage();
  const { unread } = useAlerts();
  return (
    <Link
      href="/alerts"
      aria-label={unread > 0 ? t("shell.openAlertsUnread", { n: unread }) : t("shell.openAlerts")}
      className="relative flex min-h-11 min-w-11 shrink-0 items-center justify-center p-2 text-ink"
    >
      <BellIcon />
      {unread > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-2 right-2 size-2 rounded-full border border-panel bg-ink"
        />
      )}
    </Link>
  );
}

/**
 * Top bar. Below md: brand, area chip, alerts. From md: breadcrumb, area chip,
 * alerts (the brand lives in the nav rail).
 */
export function TopBar() {
  const { t } = useLanguage();
  const pathname = usePathname();
  const crumb = t("shell.crumb", { page: t(sectionKeyFor(pathname)) });
  return (
    <header className="sticky top-0 z-(--z-chrome) flex items-center justify-between gap-2 border-b border-line bg-panel px-5 py-3 md:px-10 md:py-[15px]">
      <div className="min-w-0 shrink-0 md:hidden">
        <Brand />
      </div>
      <p className="t-control hidden whitespace-pre text-muted md:block md:font-medium">{crumb}</p>
      <div className="flex min-w-0 items-center gap-2">
        <div className="min-w-0 md:hidden">
          <AreaChip short />
        </div>
        <div className="hidden min-w-0 md:block">
          <AreaChip short={false} />
        </div>
        <AlertsButton />
      </div>
    </header>
  );
}

