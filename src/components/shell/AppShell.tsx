"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { getAreaSelection, useAreaSelection } from "@/store/areaStore";
import { SelectedSubstationProvider } from "../SelectedSubstationProvider";
import { BottomBar } from "./BottomBar";
import { MobileTopBar } from "./MobileTopBar";
import { Sidebar } from "./Sidebar";

function subscribeNever(): () => void {
  return () => {};
}

/**
 * Wraps every route with the sidebar, top bar, and bottom bar, except /setup,
 * which renders bare. Content sits in a provider keyed by substation id, so
 * drawers and sheets unmount when the selected substation changes.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const substationId = useSelectedSubstationId();
  const bare = pathname === "/setup" || pathname.startsWith("/setup/");
  // Subscribes to the stored selection so the guard re-runs when it changes.
  useAreaSelection();
  // False on the server and during hydration (where the area store reports
  // null even if a selection is stored), true afterwards.
  const hydrated = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  // Read the client snapshot directly once hydrated, never the server null.
  const needsSetup = hydrated && !bare && getAreaSelection() === null;

  // Fallback for in-app navigation and blocked inline scripts (R41.2). Never
  // runs on /setup, so it cannot loop with the pre-paint script.
  useEffect(() => {
    if (needsSetup) router.replace("/setup");
  }, [needsSetup, router]);

  // Render nothing while the redirect is pending, so the page does not flash.
  if (needsSetup) return null;

  return (
    <SelectedSubstationProvider key={substationId} substationId={substationId}>
      {bare ? (
        children
      ) : (
        <>
          <Sidebar />
          <MobileTopBar />
          <div className="flex min-h-full flex-1 flex-col pt-14 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pt-0 md:pb-0 md:pl-60">
            <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
          </div>
          <BottomBar />
        </>
      )}
    </SelectedSubstationProvider>
  );
}
