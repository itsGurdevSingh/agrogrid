"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSelectedSubstationId } from "@/hooks/useSelectedSubstation";
import { getAreaSelection, useAreaSelection } from "@/store/areaStore";
import { SelectedSubstationProvider } from "../SelectedSubstationProvider";
import { BottomBar } from "./BottomBar";
import { TopBar } from "./MobileTopBar";
import { Sidebar } from "./Sidebar";

function subscribeNever(): () => void {
  return () => {};
}

/**
 * Wraps every route with the nav rail, top bar, and bottom bar, except /setup and the staff routes (/staff, /operator, /lineman),
 * which renders bare. Content sits in a provider keyed by substation id, so
 * drawers and sheets unmount when the selected substation changes.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const substationId = useSelectedSubstationId();
  const bare = ["/setup", "/staff", "/operator", "/lineman"].some((p) => pathname === p || pathname.startsWith(`${p}/`));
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
        <div className="flex min-h-dvh items-start bg-page">
          <Sidebar />
          <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
            <TopBar />
            <main className="mx-auto w-full max-w-[1144px] flex-1 pb-[calc(64px+env(safe-area-inset-bottom))] md:pb-0">
              {children}
            </main>
          </div>
          <BottomBar />
        </div>
      )}
    </SelectedSubstationProvider>
  );
}



