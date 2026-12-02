"use client";

import { useEffect, type ReactNode } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useSubstation } from "@/hooks/useSubstation";
import { ToastHost } from "./ToastHost";
import { ingestTransitions } from "@/store/notificationStore";
import { subscribeTransitions } from "@/store/substationStore";

/**
 * Client-side wiring shared by every screen:
 * - substation state transitions feed the notification store;
 * - the <html lang> attribute follows the selected language.
 */
export function Providers({ children }: { children: ReactNode }) {
  const { lang } = useLanguage();
  // Subscribing keeps the substation store initialised and synced across tabs.
  useSubstation();

  useEffect(() => subscribeTransitions(ingestTransitions), []);

  useEffect(() => {
    document.documentElement.lang = lang === "pa" ? "pa" : "en";
  }, [lang]);

  return (
    <>
      {children}
      <ToastHost />
    </>
  );
}
