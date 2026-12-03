import type { Metadata } from "next";
import { SignInScreen } from "./SignInScreen";

export const metadata: Metadata = { title: "AgroGrid staff sign in" };

export default function StaffPage() {
  return <SignInScreen />;
}
