"use client";

import type { ReactNode } from "react";
import { BottomBar } from "./BottomBar";
import { MobileTopBar } from "./MobileTopBar";
import { Sidebar } from "./Sidebar";

/** Wraps every route with the sidebar, top bar, and bottom bar. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      <Sidebar />
      <MobileTopBar />
      <div className="flex min-h-full flex-1 flex-col pt-14 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pt-0 md:pb-0 md:pl-60">
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
      </div>
      <BottomBar />
    </>
  );
}
