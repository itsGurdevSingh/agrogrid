"use client";

import { Bell } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useAlerts } from "@/hooks/useAlerts";
import { useLanguage } from "@/hooks/useLanguage";
import { localizeNumerals } from "@/lib/clock";

export interface NotificationDrawerSlotProps {
  open: boolean;
  onClose: () => void;
}

export interface NotificationBellProps {
  /**
   * Slot for the notification drawer (task 10.4). When omitted, a minimal
   * placeholder panel is shown instead.
   */
  renderDrawer?: (props: NotificationDrawerSlotProps) => ReactNode;
}

/** Viewport-fitted panel: full-width sheet under the top bar on mobile, beside the sidebar from md. */
export const DRAWER_PANEL_CLASS =
  "fixed inset-x-4 top-[4.5rem] z-(--z-drawer) max-h-[calc(100dvh-6rem)] md:inset-x-auto md:left-64 md:top-4 md:max-h-[calc(100dvh-2rem)] md:w-96 min-w-0 overflow-y-auto break-words";

function DrawerPlaceholder({ open, onClose }: NotificationDrawerSlotProps) {
  const { t } = useLanguage();
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-label={t("notif.drawer.title")}
      className={`${DRAWER_PANEL_CLASS} rounded-lg border border-border bg-surface p-4`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{t("notif.drawer.title")}</h2>
        <button
          type="button"
          onClick={onClose}
          className="min-h-12 min-w-12 rounded-lg border border-border px-3 font-semibold"
        >
          {t("common.close")}
        </button>
      </div>
      <p className="mt-3 text-muted">{t("notif.drawer.empty")}</p>
    </div>
  );
}

/** Header bell with an Unread_Badge that is hidden when nothing is unread. */
export function NotificationBell({ renderDrawer }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const { unread } = useAlerts();
  const { lang, t } = useLanguage();

  const label =
    unread > 0
      ? t("notif.bell.labelUnread", { n: localizeNumerals(String(unread), lang) })
      : t("notif.bell.label");
  const badgeText = localizeNumerals(unread > 99 ? "99+" : String(unread), lang);
  const onClose = () => setOpen(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative inline-flex min-h-12 min-w-12 items-center justify-center rounded-lg border border-foreground text-foreground hover:bg-surface-2"
      >
        <Bell aria-hidden="true" size={28} />
        {unread > 0 && (
          <span
            data-testid="unread-badge"
            aria-hidden="true"
            className="absolute -right-2 -top-2 inline-flex min-h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-sm font-bold text-on-primary"
          >
            {badgeText}
          </span>
        )}
      </button>
      {renderDrawer ? renderDrawer({ open, onClose }) : <DrawerPlaceholder open={open} onClose={onClose} />}
    </div>
  );
}
