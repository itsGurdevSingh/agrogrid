"use client";

import type { RefObject } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/hooks/useLanguage";
import type { FeederView } from "@/lib/feeder-view";
import type { Feeder, FeederId } from "@/lib/types";
import { setMainFeeder } from "@/store/mainFeederStore";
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

/** Pick which followed feeder is shown first on Today. */
export function MainFeederSheet({
  followed,
  mainId,
  open,
  onClose,
  returnFocusRef,
}: {
  followed: readonly FeederView[];
  mainId: FeederId | undefined;
  open: boolean;
  onClose: () => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  const { lang, t } = useLanguage();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("feeders.chooseMainTitle")}
      returnFocusRef={returnFocusRef}
    >
      <p className="t-small text-muted">
        {t(followed.length === 0 ? "feeders.chooseMainEmpty" : "feeders.chooseMainBody")}
      </p>
      <ul className="flex flex-col gap-2">
        {followed.map((v) => {
          const selected = v.feeder.id === mainId;
          return (
            <li key={v.feeder.id}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setMainFeeder(v.feeder.id);
                  onClose();
                }}
                className={`t-control flex min-h-11 w-full items-center justify-between gap-3 rounded-[10px] border bg-panel px-3 py-2.5 text-left text-ink ${
                  selected ? "border-ink" : "border-line"
                }`}
              >
                <span className="min-w-0 break-words">{v.feeder.name[lang]}</span>
                <span aria-hidden="true">{selected ? "✓" : ""}</span>
                {selected && <span className="sr-only">{t("feeders.mainSelected")}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <Button variant="panel" className="w-full" onClick={onClose}>
        {t("common.cancel")}
      </Button>
    </Sheet>
  );
}
