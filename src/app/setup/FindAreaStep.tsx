"use client";

import { useEffect, useRef } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useLocate } from "@/hooks/useLocate";
import { PinCodeField, type PinVillageSelection } from "./PinCodeField";
import type { SetupStepProps } from "./types";
import { VillageSearch } from "./VillageSearch";

/** Labelled divider between the main path and the secondary options. */
function OrDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-4" role="separator" aria-label={label}>
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
      <span className="text-sm uppercase text-muted">{label}</span>
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
    </div>
  );
}

/**
 * Setup step 2: find the area by PIN code (main path), device location, or
 * village name (Requirements 43.1, 43.7, 43.11-43.13, 47.8).
 * The device position lives only in the in-memory setup state.
 */
export function FindAreaStep({ update, next, headingRef }: SetupStepProps) {
  const { t } = useLanguage();
  const { status, position, locate } = useLocate();
  const handled = useRef(false);

  const selectVillage = (sel: PinVillageSelection): void => {
    update({ pinCode: sel.pinCode, villageRef: sel.villageRef, referencePosition: null });
    next();
  };

  // useLocate enforces the 10-second limit; a fix is recorded in memory only.
  useEffect(() => {
    if (position && !handled.current) {
      handled.current = true;
      update({ referencePosition: position, pinCode: null, villageRef: null });
      next();
    }
  }, [position, update, next]);

  const locating = status === "locating";
  const failed = status === "denied" || status === "unavailable";

  return (
    <section className="min-w-0 space-y-8">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="break-words text-xl font-semibold text-foreground outline-none md:text-2xl"
      >
        {t("setup.title.area")}
      </h1>

      <PinCodeField onSelect={selectVillage} />

      <OrDivider label={t("setup.or")} />

      <div className="min-w-0 space-y-2">
        <button
          type="button"
          onClick={locate}
          disabled={locating}
          aria-disabled={locating}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-lg border border-border bg-surface px-6 text-[15px] font-semibold text-foreground hover:bg-surface-2 disabled:opacity-60"
        >
          {t("setup.location.use")}
        </button>
        <div aria-live="polite" className="min-w-0">
          {locating && <p className="text-sm text-muted">{t("locate.finding")}</p>}
          {failed && (
            <p role="alert" className="break-words text-sm text-foreground">
              {t("setup.location.error")}
            </p>
          )}
        </div>
      </div>

      <OrDivider label={t("setup.or")} />

      <VillageSearch onSelect={selectVillage} />
    </section>
  );
}

export default FindAreaStep;
