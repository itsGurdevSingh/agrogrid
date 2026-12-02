"use client";

import { useEffect, type ReactNode } from "react";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { ToastHost } from "./ToastHost";
import { ingestTransitions } from "@/store/notificationStore";
import { getPreferences, usePreferences } from "@/store/preferencesStore";
import { subscribeTransitions } from "@/store/substationStore";

/** Keeps <html data-theme> and <html lang> in step with stored preferences. */
function HtmlAttributesSync() {
  const { theme, language } = usePreferences();

  useEffect(() => {
    // Read the client snapshot directly: during hydration the hook value is the
    // server default, which would briefly override the pre-paint script's result.
    const current = getPreferences();
    const root = document.documentElement;
    root.setAttribute("data-theme", current.theme);
    root.setAttribute("lang", current.language);
  }, [theme, language]);

  return null;
}

/**
 * Client-side wiring shared by every screen:
 * - substation state transitions feed the notification store;
 * - the <html lang> attribute follows the selected language.
 */
export function Providers({ children }: { children: ReactNode }) {
  // Subscribing keeps the substation store initialised and synced across tabs.
  // Subscribing to the selected substation loads it, so its cross-tab changes
  // produce transitions for notifications.
  useSubstation(useSelectedSubstationId());

  useEffect(() => subscribeTransitions(ingestTransitions), []);

  return (
    <>
      <HtmlAttributesSync />
      {children}
      <ToastHost />
    </>
  );
}
