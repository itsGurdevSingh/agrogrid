"use client";

import { useLanguage } from "@/hooks/useLanguage";
import { LanguageToggle } from "./LanguageToggle";
import { MainNav } from "./MainNav";
import { NotificationBell } from "./NotificationBell";
import { NotificationDrawer } from "./NotificationDrawer";

/** Header shown on every farmer screen. */
export function AppHeader() {
  const { t } = useLanguage();
  return (
    <header className="sticky top-0 z-40 border-b-2 border-border bg-background">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-2xl font-extrabold leading-tight">{t("app.name")}</p>
          <p className="hidden truncate text-base text-muted sm:block">{t("app.tagline")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <LanguageToggle />
          <NotificationBell renderDrawer={(props) => <NotificationDrawer {...props} />} />
        </div>
      </div>
      <MainNav />
    </header>
  );
}
