"use client";

import { Button } from "@/components/ui/Button";
import { removeDraftOp } from "@/store/draftStore";
import { notify } from "@/store/feedbackStore";
import { useDraftView } from "./useDraftView";

/** A change waiting in the draft, shown on the card it affects, with Undo. */
export function Pending({ text, opId }: { text: string; opId: string }) {
  const { substationId } = useDraftView();
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-[10px] bg-soft px-3 py-2">
      <span className="t-label shrink-0 rounded-md bg-panel px-[7px] py-[5px] text-ink">In draft</span>
      <span className="t-small min-w-0 flex-1 break-words text-ink">{text}</span>
      <Button
        variant="ghost"
        className="!min-h-11 !px-3 !py-2"
        onClick={() => {
          removeDraftOp(substationId, opId);
          notify("done", "Draft change undone", { detail: text });
        }}
      >
        Undo
      </Button>
    </div>
  );
}
