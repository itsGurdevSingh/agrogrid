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

/** One permit: place, status, feeders, work window, and who did what, as a short list. */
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
  const when = (ms: number) => `${fmt.day(ms)}, ${fmt.time(ms)}`;
  const steps: Array<[string, string]> = [[`Requested by ${permit.requestedBy.name}`, when(permit.requestedAtMs)]];
  if (permit.approvedBy !== undefined && permit.approvedAtMs !== undefined) steps.push([`Approved by ${permit.approvedBy.name}`, when(permit.approvedAtMs)]);
  if (permit.rejectedBy !== undefined) steps.push([`Rejected by ${permit.rejectedBy.name}: ${permit.rejectedReason ?? ""}`, permit.closedAtMs !== undefined ? when(permit.closedAtMs) : ""]);
  if (permit.workDoneAtMs !== undefined) steps.push(["Lineman confirmed the work is finished", when(permit.workDoneAtMs)]);
  if (permit.closedBy !== undefined && permit.closedAtMs !== undefined) {
    steps.push([permit.closeMode === "OVERRIDE" ? `Revoked by ${permit.closedBy.name}, who took responsibility` : `Revoked by ${permit.closedBy.name}`, when(permit.closedAtMs)]);
  }
  if (permit.cancelledBy !== undefined) steps.push([`Withdrawn by ${permit.cancelledBy.name}`, permit.closedAtMs !== undefined ? when(permit.closedAtMs) : ""]);
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <h3 className="t-row min-w-0 break-words text-ink">{permit.lane}</h3>
        <Pill>{permitStatusWord(permit, nowMs)}</Pill>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="t-small text-muted">Feeders</dt>
        <dd className="t-small break-words text-ink">{feeders}</dd>
        <dt className="t-small text-muted">Work</dt>
        <dd className="t-small break-words text-ink">{permit.reason}</dd>
        <dt className="t-small text-muted">When</dt>
        <dd className="t-small break-words tabular-nums text-ink">
          {when(permit.startMs)} to {fmt.time(permit.endMs)}
        </dd>
      </dl>
      <ol className="flex flex-col gap-1 border-l border-line pl-3">
        {steps.map(([what, at]) => (
          <li key={what} className="t-small break-words text-muted">
            <span className="text-ink">{what}</span>
            {at !== "" && <span className="tabular-nums">, {at}</span>}
          </li>
        ))}
      </ol>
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
