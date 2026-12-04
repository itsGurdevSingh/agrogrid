import type { Metadata } from "next";
import type { ReactNode } from "react";
import { StaffShell } from "@/components/staff/StaffShell";

export const metadata: Metadata = { title: "AgroGrid lineman" };

export default function LinemanLayout({ children }: { children: ReactNode }) {
  return <StaffShell role="LINEMAN">{children}</StaffShell>;
}
