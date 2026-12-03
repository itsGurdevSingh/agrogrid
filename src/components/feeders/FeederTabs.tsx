"use client";

import { Chip } from "@/components/ui/Button";
import { useLanguage } from "@/hooks/useLanguage";

/** "My feeders" / "Find feeders" navigation chips. */
export function FeederTabs({ active }: { active: "my" | "find" }) {
  const { t } = useLanguage();
  return (
    <nav aria-label={t("nav.feeders")} className="flex flex-wrap items-center gap-2">
      <Chip active={active === "my"} href="/feeders">
        {t("feeders.myTitle")}
      </Chip>
      <Chip active={active === "find"} href="/feeders/find">
        {t("feeders.findTab")}
      </Chip>
    </nav>
  );
}
