"use client";

import { Pill } from "@/components/ui/Pill";
import type { Permit } from "@/lib/permits";
import { feederLabel, type StaffFormat } from "./useStaff";
import type { SubstationSnapshot } from "@/store/substationStore";

export function permitStatusWord(p: Permit, nowMs: number): string {
  switch (p.status) {
    case "REQUESTED":
      return "Waiting for approval";
    case "APPROVED":
      return nowMs < p.startMs ? "Approved, not started" : "Approved, work in progress";
    case "WORK_DONE":
      return "Work finished, waiting to be revoked";
    case "CLOSED":
      return p.closeMode === "OVERRIDE" ? "Closed without lineman's confirmation" : "Closed";
    case "REJECTED":
      return "Rejected";
    case "CANCELLED":
      return "Cancelled";
  }
}

/** One permit: status, lane, feeders, window and who did what. */
export function PermitSummary({
  permit,
  snapshot,
  fmt,
  nowMs,
}: {
  permit: Permit;
  snapshot: SubstationSnapshot;
  fmt: StaffFormat;
  nowMs: number;
}) {
  const feeders = permit.feederIds.map((id) => feederLabel(snapshot, id)).join(", ");
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="t-row min-w-0 break-words text-ink">{permit.lane}</span>
        <Pill>{permitStatusWord(permit, nowMs)}</Pill>
      </div>
      <p className="t-small break-words text-muted">
        {feeders}. {permit.reason}
      </p>
      <p className="t-small break-words tabular-nums text-muted">
        Work window {fmt.dateTime(permit.startMs)} to {fmt.dateTime(permit.endMs)}
      </p>
      <p className="t-small break-words tabular-nums text-muted">
        Requested by {permit.requestedBy.name} at {fmt.dateTime(permit.requestedAtMs)}.
        {permit.approvedBy !== undefined && permit.approvedAtMs !== undefined ? ` Approved by ${permit.approvedBy.name} at ${fmt.dateTime(permit.approvedAtMs)}.` : ""}
        {permit.rejectedBy !== undefined ? ` Rejected by ${permit.rejectedBy.name}: ${permit.rejectedReason ?? ""}.` : ""}
        {permit.workDoneAtMs !== undefined ? ` Lineman confirmed finished work at ${fmt.dateTime(permit.workDoneAtMs)}.` : ""}
        {permit.closedBy !== undefined && permit.closedAtMs !== undefined ? ` Revoked by ${permit.closedBy.name} at ${fmt.dateTime(permit.closedAtMs)}.` : ""}
      </p>
      {permit.evidence?.kind === "LETTER" && <p className="t-small break-words text-muted">Letter: {permit.evidence.letter}</p>}
      {permit.evidence?.kind === "IMAGE" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={permit.evidence.imageDataUrl} alt="Application attached by the operator" className="max-h-48 w-fit max-w-full rounded-lg border border-line" />
      )}
    </div>
  );
}

/** Reads an image file and shrinks it so it fits in browser storage. */
export function fileToDataUrl(file: File, maxSide = 1000): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Choose an image file"));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The file could not be read"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("The image could not be opened"));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (ctx === null) {
          reject(new Error("The image could not be processed"));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
