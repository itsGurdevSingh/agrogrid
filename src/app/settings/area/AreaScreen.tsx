"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SubstationPicker } from "@/components/area/SubstationPicker";
import { PageHeading, PageRegions, Screen } from "@/components/ui/Layout";
import { useLanguage } from "@/hooks/useLanguage";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { getSubstation } from "@/lib/seed";
import { setAreaSelection } from "@/store/areaStore";

/** Change area: one step, no setup flow. Pick a substation and save. */
export function AreaScreen() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const currentId = useSelectedSubstationId();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const selectedId = pickedId ?? currentId;
  const chosen = getSubstation(selectedId);
  const current = getSubstation(currentId);

  const save = () => {
    if (chosen === undefined) return;
    if (chosen.id !== currentId) {
      setAreaSelection({ substationId: chosen.id, pinCode: chosen.pinCodes[0] ?? null, villageRef: null });
      router.push("/feeders");
    } else {
      router.push("/settings");
    }
  };

  return (
    <Screen>
      <Link href="/settings" className="t-control flex min-h-11 w-fit items-center text-muted">
        {t("area.back")}
      </Link>
      <PageHeading title={t("area.changeTitle")} subtitle={t("area.changeSub")} />
      <PageRegions
        primary={
          <>
            {current !== undefined && (
              <p className="t-small text-muted">{t("area.current", { name: current.name[lang] })}</p>
            )}
            <SubstationPicker selectedId={selectedId} onSelect={setPickedId} />
            <p className="t-small text-muted">{t("area.keepNote")}</p>
            <button
              type="button"
              disabled={chosen === undefined}
              onClick={save}
              className="t-control flex min-h-12 w-full items-center justify-center rounded-lg bg-ink p-3 text-on-ink disabled:opacity-50"
            >
              {chosen === undefined ? t("area.pickFirst") : t("area.save")}
            </button>
          </>
        }
      />
    </Screen>
  );
}
