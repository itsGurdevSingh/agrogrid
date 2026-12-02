import { Suspense } from "react";
import { SetupFlow } from "./SetupFlow";

export default function SetupPage() {
  return (
    <Suspense fallback={null}>
      <SetupFlow />
    </Suspense>
  );
}
