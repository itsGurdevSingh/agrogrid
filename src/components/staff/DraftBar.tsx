"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Pill } from "@/components/ui/Pill";
import { Sheet } from "@/components/ui/Sheet";
import { discardDraft, redoDraft, removeDraftOp, undoDraft } from "@/store/draftStore";
import { publish } from "@/store/staffApi";
import { Message, TextField } from "./forms";
import { balanceText } from "./chart-data";
import { feederLabel } from "./useStaff";
import { useDraftView } from "./useDraftView";

/** The review dialog: every change, the balance effects, and the Publish button. */
function PublishSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, substationId, snapshot, nowMs, fmt, view, draft } = useDraftView();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (view === null || user === null || nowMs === null) return null;
  const errorIds = new Set(view.errors.map((e) => e.opId));
  const blocked = view.errors.length > 0 || view.problems.length > 0;
  const changed = Object.entries(view.changes).filter(([, m]) => m !== 0);

  return (
    <Sheet open={open} onClose={onClose} title="Review and publish">
      <p className="t-small text-muted">Farmers will see these changes as soon as you publish. They are recorded under your name ({user.name}).</p>
      <ul className="flex flex-col divide-y divide-line">
        {view.lines.map((l) => (
          <li key={l.opId} className="flex min-w-0 items-start gap-2 py-2">
            <span className="t-small min-w-0 flex-1 break-words text-ink">
              {l.text}
              {errorIds.has(l.opId) && <span className="block text-muted">Cannot be applied: {view.errors.find((e) => e.opId === l.opId)?.error}</span>}
            </span>
            <button type="button" onClick={() => removeDraftOp(substationId, l.opId)} aria-label={`Remove: ${l.text}`} className="t-control min-h-11 shrink-0 rounded-lg px-2 text-muted">
              Remove
            </button>
          </li>
        ))}
      </ul>
      {changed.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="t-control text-ink">Balance after publishing</p>
          {changed.map(([id, m]) => (
            <p key={id} className="t-small tabular-nums text-muted">
              {feederLabel(snapshot, id)}: {m > 0 ? "+" : ""}
              {m} min ({balanceText(m)})
            </p>
          ))}
        </div>
      )}
      {view.problems.length > 0 && (
        <Message error={`More than ${view.ctx.capacity} feeder${view.ctx.capacity === 1 ? "" : "s"} would run at once from ${fmt.dateTime(view.problems[0].startMs)}. Fix the overlap before publishing.`} />
      )}
      <TextField label="Note for the history (optional)" value={note} onChange={setNote} />
      <Message error={error} />
      <Button
        className="w-full"
        disabled={blocked || busy || draft.ops.length === 0}
        onClick={async () => {
          if (busy) return;
          setBusy(true);
          const r = await publish(substationId, user, nowMs, note, fmt.time);
          setBusy(false);
          if (r.ok) {
            setNote("");
            setError(null);
            onClose();
          } else setError(r.error);
        }}
      >
        Publish {draft.ops.length} change{draft.ops.length === 1 ? "" : "s"}
      </Button>
      <Button variant="panel" className="w-full" onClick={onClose}>
        Keep editing
      </Button>
    </Sheet>
  );
}

/** Operator draft bar: undo, redo, discard and publish. Shown on every operator page. */
export function DraftBar() {
  const { substationId, draft, view } = useDraftView();
  const [open, setOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const publishRef = useRef<HTMLButtonElement>(null);
  const n = draft.ops.length;
  const bad = view !== null && (view.errors.length > 0 || view.problems.length > 0);

  return (
    <div role="region" aria-label="Draft" className="sticky top-0 z-30 flex flex-wrap items-center gap-2 border-b border-line bg-panel px-5 py-2 md:px-10">
      <Pill tone={n === 0 ? "muted" : "soft"}>{n === 0 ? "No draft changes" : `Draft: ${n} change${n === 1 ? "" : "s"}, not published`}</Pill>
      {bad && <Pill>Needs attention</Pill>}
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Button variant="outline" className="!min-h-11 !px-3 !py-2" disabled={n === 0} onClick={() => undoDraft(substationId)}>
          Undo
        </Button>
        <Button variant="outline" className="!min-h-11 !px-3 !py-2" disabled={draft.redo.length === 0} onClick={() => redoDraft(substationId)}>
          Redo
        </Button>
        {confirmDiscard ? (
          <>
            <Button
              variant="outline"
              className="!min-h-11 !px-3 !py-2"
              onClick={() => {
                discardDraft(substationId);
                setConfirmDiscard(false);
              }}
            >
              Yes, discard all
            </Button>
            <Button variant="outline" className="!min-h-11 !px-3 !py-2" onClick={() => setConfirmDiscard(false)}>
              Keep
            </Button>
          </>
        ) : (
          <Button variant="outline" className="!min-h-11 !px-3 !py-2" disabled={n === 0} onClick={() => setConfirmDiscard(true)}>
            Discard
          </Button>
        )}
        <button
          ref={publishRef}
          type="button"
          disabled={n === 0}
          onClick={() => setOpen(true)}
          className="t-control min-h-11 rounded-lg bg-ink px-4 text-on-ink disabled:opacity-50"
        >
          Review and publish
        </button>
      </div>
      <PublishSheet open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
