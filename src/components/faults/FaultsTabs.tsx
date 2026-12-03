"use client";

import { Chip } from "@/components/ui/Button";
import { useLanguage } from "@/hooks/useLanguage";

/** "Faults" / "Alerts" navigation chips. */
export function FaultsTabs({ active }: { active: "faults" | "alerts" }) {
  const { t } = useLanguage();
  return (
    <nav aria-label={t("nav.faults")} className="flex flex-wrap items-center gap-2">
      <Chip active={active === "faults"} href="/faults">
        {t("faults.tab")}
      </Chip>
      <Chip active={active === "alerts"} href="/alerts">
        {t("faults.alertsTab")}
      </Chip>
    </nav>
  );
}
