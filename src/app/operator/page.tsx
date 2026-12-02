import type { Metadata } from "next";
import { OperatorGate } from "@/components/operator/OperatorGate";
import PowerControls from "@/components/operator/PowerControls";
import FaultForm from "@/components/operator/FaultForm";
import { RotateShift } from "@/components/operator/RotateShift";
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
      <div className="space-y-6">
        <h1 className="text-3xl font-extrabold">Operator panel</h1>
        <PowerControls />
        <FaultForm />
        <RotateShift />
        <ClockControl />
        <ActionLog />
        <ResetControl />
      </div>
    </OperatorGate>
  );
}
