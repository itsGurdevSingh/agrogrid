"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { BoltIcon } from "@/components/icons/mono";
import { Pill } from "@/components/ui/Pill";
import type { StaffRole } from "@/lib/registry";
import { signOut } from "@/store/staffApi";
import { DraftBar } from "./DraftBar";
import { StaffToasts } from "./StaffToasts";
import { useStaff } from "./useStaff";

interface StaffNavItem {
  href: string;
  label: string;
  exact?: boolean;
}

export const OPERATOR_NAV: readonly StaffNavItem[] = [
  { href: "/operator", label: "Overview", exact: true },
  { href: "/operator/schedule", label: "Schedule" },
  { href: "/operator/faults", label: "Faults" },
  { href: "/operator/permits", label: "Permits" },
  { href: "/operator/balance", label: "Balance" },
  { href: "/operator/registry", label: "Registry" },
  { href: "/operator/people", label: "People" },
];

export const LINEMAN_NAV: readonly StaffNavItem[] = [
  { href: "/lineman", label: "Overview", exact: true },
  { href: "/lineman/permits", label: "Permits" },
];

const subscribeNever = (): (() => void) => () => {};

function isActive(pathname: string, item: StaffNavItem): boolean {
  return item.exact === true ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/** The logo mark with the word "Staff". */
export function StaffBrand() {
  return (
    <Link href="/staff" className="flex items-center gap-[9px]" aria-label="AgroGrid staff">
      <span className="flex items-center rounded-lg bg-hero p-1.5 text-hero-ink">
        <BoltIcon />
      </span>
      <span className="t-section whitespace-nowrap text-ink">AgroGrid</span>
      <Pill>Staff</Pill>
    </Link>
  );
}

/**
 * Shell for operator and lineman pages: sidebar from md, top bar and a scrolling tab strip below.
 * Sends anyone who is not signed in with the right role to the sign-in page.
 */
export function StaffShell({ role, children }: { role: StaffRole; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useStaff();
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const allowed = user !== null && user.role === role;
  const nav = role === "OPERATOR" ? OPERATOR_NAV : LINEMAN_NAV;

  useEffect(() => {
    if (hydrated && !allowed) router.replace("/staff");
  }, [hydrated, allowed, router]);

  if (!hydrated || !allowed || user === null) {
    return (
      <p role="status" className="t-small p-5 text-muted">
        Checking your sign in...
      </p>
    );
  }

  const leave = () => {
    void signOut();
    router.replace("/staff");
  };

  return (
    <div className="flex min-h-dvh items-start bg-page">
      <aside className="sticky top-0 hidden h-dvh w-[216px] shrink-0 flex-col gap-[18px] overflow-y-auto border-r border-line bg-panel px-5 py-7 md:flex">
        <StaffBrand />
        <nav aria-label="Staff" className="flex flex-col gap-1.5">
          <p className="t-label text-muted">{role === "OPERATOR" ? "OPERATOR" : "LINEMAN"}</p>
          {nav.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`t-control flex min-h-11 items-center rounded-[10px] px-[11px] py-3 text-ink ${active ? "bg-soft font-semibold" : ""}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-2">
          <Link href="/" className="t-control flex min-h-11 items-center rounded-[10px] px-[11px] text-muted">
            View farmer app
          </Link>
          <div className="flex flex-col gap-0.5 rounded-[10px] bg-soft p-3">
            <p className="t-row break-words text-ink">{user.name}</p>
            <p className="t-small text-muted">{role === "OPERATOR" ? "Operator" : "Lineman"}</p>
          </div>
          <button type="button" onClick={leave} className="t-control min-h-11 rounded-[10px] border border-line bg-panel px-3 text-ink">
            Sign out
          </button>
        </div>
      </aside>
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <header className="flex min-h-14 items-center justify-between gap-3 border-b border-line bg-panel px-5 md:hidden">
          <StaffBrand />
          <button type="button" onClick={leave} className="t-control min-h-11 rounded-lg bg-soft px-3 text-ink">
            Sign out
          </button>
        </header>
        <nav aria-label="Staff sections" className="flex gap-2 overflow-x-auto border-b border-line bg-panel px-5 py-2 md:hidden">
          {nav.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`t-control inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 ${active ? "bg-ink text-on-ink" : "bg-soft text-ink"}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        {role === "OPERATOR" && <DraftBar />}
        <main className={`mx-auto w-full flex-1 px-5 pt-6 pb-8 md:px-10 md:pt-7 ${role === "OPERATOR" ? "max-w-[1600px]" : "max-w-[1144px]"}`}>
          <div className="flex min-w-0 flex-col gap-5 md:gap-8">{children}</div>
        </main>
        <StaffToasts />
      </div>
    </div>
  );
}
