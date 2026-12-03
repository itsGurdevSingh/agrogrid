"use client";

import type { RefObject } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/hooks/useLanguage";
import type { Feeder } from "@/lib/types";
import { followFeeder, unfollowFeeder } from "./feeder-actions";

/** Follow or unfollow confirmation (full-width stacked buttons, per Figma). */
export function FollowSheet({
  feeder,
  mode,
  open,
  onClose,
  returnFocusRef,
}: {
  feeder: Feeder;
  mode: "follow" | "unfollow";
  open: boolean;
  onClose: () => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  const { lang, t } = useLanguage();
  const follow = mode === "follow";
  const confirm = () => {
    if (follow) followFeeder(feeder.id);
    else unfollowFeeder(feeder.id);
    onClose();
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t(follow ? "feeders.followConfirmTitle" : "feeders.unfollowConfirmTitle")}
      returnFocusRef={returnFocusRef}
    >
      <p className="t-row text-ink">{feeder.name[lang]}</p>
      <p className="t-small text-muted">
        {t(follow ? "feeders.followConfirmBody" : "feeders.unfollowConfirmBody")}
      </p>
      <Button variant="panel" className="w-full !bg-ink !text-on-ink" onClick={confirm}>
        {t(follow ? "feeders.followConfirm" : "feeders.unfollowConfirm")}
      </Button>
      <Button variant="panel" className="w-full" onClick={onClose}>
        {t("common.cancel")}
      </Button>
    </Sheet>
  );
}
