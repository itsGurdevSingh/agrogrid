"use client";

import { useLanguage } from "@/hooks/useLanguage";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { getSubstation } from "@/lib/seed";
import { useAreaSelection } from "@/store/areaStore";

/**
 * Short place name for the top-bar chip: the saved village when there is one,
 * otherwise the substation name without its suffix.
 */
export function useAreaLabel(): string {
  const { lang } = useLanguage();
  const substationId = useSelectedSubstationId();
  const area = useAreaSelection();
  const substation = getSubstation(substationId);
  const village =
    area?.villageRef != null
      ? substation?.villages.find((v) => v.id === area.villageRef)?.name[lang]
      : undefined;
  if (village !== undefined) return village;
  if (area?.villageRef != null && area.villageRef.length > 0) return area.villageRef;
  return substation?.name[lang] ?? "";
}
