"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppHeader } from "@/components/AppHeader";
import { BottomBar } from "./BottomBar";
import { NavRail } from "./NavRail";

/** Wraps every route except /operator with the header, rail, and bottom bar. */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/operator" || pathname.startsWith("/operator/")) {
    return <>{children}</>;
  }
  return (
    <>
      <NavRail />
      <div className="flex min-h-full flex-1 flex-col pb-[calc(68px+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-[88px]">
        <AppHeader />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-4">{children}</main>
      </div>
      <BottomBar />
    </>
  );
}
