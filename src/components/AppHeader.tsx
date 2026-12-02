"use client";

import Link from "next/link";
import { useLanguage } from "@/hooks/useLanguage";
import { OPERATOR_ITEM } from "@/components/shell/nav-items";
import { NotificationBell } from "./NotificationBell";
import { NotificationDrawer } from "./NotificationDrawer";

/** Slim top bar on every farmer screen: app name and notification bell. */
export function AppHeader() {
  const { t } = useLanguage();
  const { Icon } = OPERATOR_ITEM;
  return (
    <header className="sticky top-0 z-30 border-b-2 border-border bg-background">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-2">
        <div className="min-w-0">
          <p className="truncate text-2xl font-extrabold leading-tight">{t("app.name")}</p>
          <p className="hidden truncate text-base text-muted sm:block">{t("app.tagline")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {/* The rail carries the Operator link at lg+. */}
          <Link
            href={OPERATOR_ITEM.href}
            aria-label={t(OPERATOR_ITEM.labelKey)}
            className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-lg border-2 border-border text-foreground lg:hidden"
          >
            <Icon size={26} />
          </Link>
          <NotificationBell renderDrawer={(props) => <NotificationDrawer {...props} />} />
        </div>
      </div>
    </header>
  );
}
