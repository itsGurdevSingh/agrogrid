"use client";

import type { ReactNode } from "react";
import { LocationIcon, MinusIcon, PlusIcon } from "@/components/icons";
import { useLanguage } from "@/hooks/useLanguage";

export interface MapControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocate: () => void;
  className?: string;
}

const BUTTON_CLASS =
  "inline-flex h-12 w-12 items-center justify-center rounded-full text-foreground hover:bg-accent hover:text-on-accent focus-visible:outline-2 focus-visible:outline-accent";

function ControlButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={BUTTON_CLASS}>
      {children}
    </button>
  );
}

/** Floating zoom in, zoom out and Locate Me controls (48x48 targets). */
export function MapControls({ onZoomIn, onZoomOut, onLocate, className = "" }: MapControlsProps) {
  const { t } = useLanguage();
  return (
    <div
      role="group"
      aria-label={t("mapctl.group")}
      className={`flex flex-col gap-1 rounded-full border border-border bg-surface/85 p-1 shadow-lg backdrop-blur-md ${className}`}
    >
      <ControlButton label={t("mapctl.zoomIn")} onClick={onZoomIn}>
        <PlusIcon />
      </ControlButton>
      <ControlButton label={t("mapctl.zoomOut")} onClick={onZoomOut}>
        <MinusIcon />
      </ControlButton>
      <ControlButton label={t("mapctl.locateMe")} onClick={onLocate}>
        <LocationIcon />
      </ControlButton>
    </div>
  );
}
