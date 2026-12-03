import type { Metadata } from "next";
import { OperatorGate } from "@/components/operator/OperatorGate";
import PowerControls from "@/components/operator/PowerControls";
import FaultForm from "@/components/operator/FaultForm";
import { RotateShift } from "@/components/operator/RotateShift";
import { OperatorReports } from "@/components/operator/OperatorReports";
import { ActionLog } from "@/components/operator/ActionLog";
import { ClockControl } from "@/components/operator/ClockControl";
import { ResetControl } from "@/components/operator/ResetControl";

export const metadata: Metadata = {
  title: "AgroGrid Operator",
};

// Operator text is English only (Req 15.10). All controls mutate the shared
// substation store, which farmer screens subscribe to (Req 14.2).
export default function OperatorPage() {
  return (
    <OperatorGate>
      <div className="mx-auto w-full max-w-6xl space-y-8 px-5 py-6 md:px-10">
        <h1 className="text-2xl font-semibold">Operator panel</h1>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
          <div className="space-y-8">
            <PowerControls />
            <OperatorReports />
            <FaultForm />
          </div>
          <div className="space-y-8">
            <RotateShift />
            <ClockControl />
            <ActionLog />
            <ResetControl />
          </div>
        </div>
      </div>
    </OperatorGate>
  );
}

