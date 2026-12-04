"use client";

import { useState, useSyncExternalStore } from "react";
import { RedoIcon, SendIcon, TrashIcon, UndoIcon } from "@/components/icons/mono";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { Pill } from "@/components/ui/Pill";
import { Sheet } from "@/components/ui/Sheet";
import { discardDraft, redoDraft, removeDraftOp, undoDraft } from "@/store/draftStore";
import { getServerSyncStatus, getSyncStatus, subscribeSyncMode, type SyncStatus } from "@/store/remoteSync";
import { publish } from "@/store/staffApi";
import { notify } from "@/store/feedbackStore";
import { Message, TextField } from "./forms";
import { balanceText } from "./chart-data";
import { feederLabel } from "./useStaff";
import { useDraftView } from "./useDraftView";

function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribeSyncMode, getSyncStatus, getServerSyncStatus);
}

/** The review dialog: every change, the balance effects, and the Publish button. */
function PublishSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, substationId, snapshot, nowMs, fmt, view, draft } = useDraftView();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (view === null || user === null || nowMs === null) return null;
  const errorIds = new Set(view.errors.map((e) => e.opId));
  const changed = Object.entries(view.changes).filter(([, m]) => m !== 0);
  const cap = view.ctx.capacity;
  const capText = `${cap} feeder${cap === 1 ? "" : "s"}`;

  // Say exactly why Publish cannot be pressed.
  const reason =
    draft.ops.length === 0
      ? "There is nothing to publish."
      : view.errors.length > 0
        ? `${view.errors.length} change${view.errors.length === 1 ? "" : "s"} cannot be applied any more (marked below). Remove ${view.errors.length === 1 ? "it" : "them"} to publish.`
        : view.problems.length > 0
          ? `This draft puts more than ${capText} on at once from ${fmt.dateTime(view.problems[0].startMs)}. Shorten or move a window, or raise the capacity.`
          : null;

  return (
    <Sheet open={open} onClose={onClose} title="Review and publish">
      <p className="t-small text-muted">Farmers see these changes as soon as you publish. They are recorded under your name ({user.name}).</p>
      <ul className="flex flex-col divide-y divide-line">
        {view.lines.map((l) => (
          <li key={l.opId} className="flex min-w-0 items-center gap-2 py-1.5">
            <span className="t-small min-w-0 flex-1 break-words text-ink">
              {l.text}
              {errorIds.has(l.opId) && <span className="block text-muted">Cannot be applied: {view.errors.find((e) => e.opId === l.opId)?.error}</span>}
            </span>
            <IconButton label={`Remove: ${l.text}`} onClick={() => {
              removeDraftOp(substationId, l.opId);
              notify("done", "Removed from draft", { detail: l.text });
            }}>
              <TrashIcon size={18} />
            </IconButton>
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
      {view.existingProblems.length > 0 && (
        <p className="t-small text-muted">
          Note: the published schedule already puts more than {capText} on at once from {fmt.dateTime(view.existingProblems[0].startMs)}. This does not block publishing.
        </p>
      )}
      <TextField label="Note for the history (optional)" value={note} onChange={setNote} />
      {reason !== null && <Message error={reason} />}
      <Message error={error} />
      <Button
        className="w-full"
        loading={busy}
        loadingText="Publishing..."
        disabled={reason !== null}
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
        {`Publish ${draft.ops.length} change${draft.ops.length === 1 ? "" : "s"}`}
      </Button>
      <Button variant="panel" className="w-full" onClick={onClose}>
        Keep editing
      </Button>
    </Sheet>
  );
}

function StatusText({ status }: { status: SyncStatus }) {
  if (status.kind === "saving") return <span className="t-small text-muted">Saving...</span>;
  if (status.kind === "saved") return <span className="t-small text-muted">Saved</span>;
  if (status.kind === "error") {
    return (
      <span role="alert" className="t-small min-w-0 break-words text-ink">
        <span className="t-label mr-2 rounded-md bg-soft px-[7px] py-[5px]">Not saved</span>
        {status.message}
      </span>
    );
  }
  return null;
}

/** Operator draft bar: the draft's state, undo, redo, discard and publish. Controls show only when there is a draft. */
export function DraftBar() {
  const { substationId, draft, view } = useDraftView();
  const status = useSyncStatus();
  const [open, setOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const n = draft.ops.length;
  const canRedo = draft.redo.length > 0;
  const active = n > 0 || canRedo;
  const bad = view !== null && (view.errors.length > 0 || view.problems.length > 0);

  return (
    <div role="region" aria-label="Draft" className="sticky top-0 z-30 flex min-h-[61px] flex-wrap items-center gap-2 border-b border-line bg-panel px-5 py-2 md:px-10">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <Pill tone={n === 0 ? "muted" : "soft"}>{n === 0 ? "Everything is published" : `Draft: ${n} change${n === 1 ? "" : "s"}, not published`}</Pill>
        {bad && <Pill>Needs attention</Pill>}
        <StatusText status={status} />
      </div>
      {active && (
        <div className="flex items-center gap-2">
          <IconButton label="Undo" disabled={n === 0} onClick={() => undoDraft(substationId)}>
            <UndoIcon />
          </IconButton>
          <IconButton label="Redo" disabled={!canRedo} onClick={() => redoDraft(substationId)}>
            <RedoIcon />
          </IconButton>
          {n > 0 &&
            (confirmDiscard ? (
              <span className="flex items-center gap-2">
                <span className="t-small text-ink">Discard all?</span>
                <Button
                  variant="outline"
                  className="!min-h-11 !px-3 !py-2"
                  onClick={() => {
                    discardDraft(substationId);
                    setConfirmDiscard(false);
                    notify("done", "Draft discarded");
                  }}
                >
                  Discard
                </Button>
                <Button variant="outline" className="!min-h-11 !px-3 !py-2" onClick={() => setConfirmDiscard(false)}>
                  Keep
                </Button>
              </span>
            ) : (
              <IconButton label="Discard all draft changes" onClick={() => setConfirmDiscard(true)}>
                <TrashIcon />
              </IconButton>
            ))}
          {n > 0 && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="t-control inline-flex min-h-11 items-center gap-2 rounded-lg bg-ink px-4 text-on-ink"
            >
              <SendIcon />
              Publish
            </button>
          )}
        </div>
      )}
      <PublishSheet open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
