import type { Metadata } from "next";
import type { ReactNode } from "react";
import { StaffShell } from "@/components/staff/StaffShell";

export const metadata: Metadata = { title: "AgroGrid operator" };

export default function OperatorLayout({ children }: { children: ReactNode }) {
  return <StaffShell role="OPERATOR">{children}</StaffShell>;
}
