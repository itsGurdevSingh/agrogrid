import { Suspense } from "react";
import { ReportScreen } from "./ReportScreen";

export default function ReportPage() {
  return (
    <Suspense fallback={null}>
      <ReportScreen />
    </Suspense>
  );
}
