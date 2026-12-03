import { Suspense } from "react";
import { ReportsScreen } from "./ReportsScreen";

export default function ReportsPage() {
  return (
    <Suspense fallback={null}>
      <ReportsScreen />
    </Suspense>
  );
}
