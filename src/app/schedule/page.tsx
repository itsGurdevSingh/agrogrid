import { Suspense } from "react";
import { ScheduleScreen } from "./ScheduleScreen";

export default function SchedulePage() {
  return (
    <Suspense fallback={null}>
      <ScheduleScreen />
    </Suspense>
  );
}
