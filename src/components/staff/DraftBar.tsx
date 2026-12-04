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
import { summarizeDraft, type ChangeKind, type ChangeLine } from "./publish-summary";
import { feederLabel } from "./useStaff";
import { useDraftView } from "./useDraftView";

function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribeSyncMode, getSyncStatus, getServerSyncStatus);
}

const KIND_TAG: Record<ChangeKind, string> = { Supply: "Power", Fault: "Fault", Cut: "Cut", Permit: "Permit" };

/** One change: a small kind tag, a short sentence, and a remove icon. */
function ChangeRow({ line, onRemove }: { line: ChangeLine; onRemove: () => void }) {
  return (
    <li className="flex min-w-0 items-center gap-2.5 py-1">
      <span className="t-label w-14 shrink-0 rounded-md bg-soft px-[7px] py-[5px] text-center text-ink">{KIND_TAG[line.kind]}</span>
      <span className="t-small min-w-0 flex-1 break-words tabular-nums text-ink">
        {line.text}
        {line.error !== undefined && <span className="block text-muted">Cannot be applied: {line.error}</span>}
      </span>
      <IconButton label={`Remove from draft: ${line.text}`} onClick={onRemove}>
        <TrashIcon size={18} />
      </IconButton>
    </li>
  );
}

function balanceWords(m: number): string {
  if (m === 0) return "Balance unchanged";
  return m > 0 ? `+${m} min owed` : `${m} min (got extra)`;
}

/** The review dialog: changes grouped by feeder in plain words, balance effect per feeder, and Publish. */
function PublishSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, substationId, snapshot, nowMs, fmt, view, draft } = useDraftView();
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (view === null || user === null || nowMs === null) return null;
  const cap = view.ctx.capacity;
  const capText = `${cap} feeder${cap === 1 ? "" : "s"}`;
  const feederIds = Object.keys(snapshot.state.feeders);
  const summary = summarizeDraft({
    ops: draft.ops,
    errors: view.errors,
    changes: view.changes,
    feederIds,
    permits: view.published.permits,
    fmt,
    todayStartMs: Math.floor(nowMs / 86_400_000) * 86_400_000,
  });
  // Count what the operator sees: a chain of moves of one window is one change.
  const n = summary.groups.reduce((sum, g) => sum + g.lines.length, 0) + summary.permits.length;
  const remove = (line: ChangeLine) => {
    for (const id of line.opIds) removeDraftOp(substationId, id);
    notify("done", "Removed from draft", { detail: line.text });
  };
  const countText = (Object.entries(summary.counts) as Array<[ChangeKind, number]>)
    .filter(([, c]) => c > 0)
    .map(([k, c]) => `${c} ${k === "Supply" ? "power" : k.toLowerCase()} change${c === 1 ? "" : "s"}`)
    .join(", ");

  // Say exactly why Publish cannot be pressed.
  const reason =
    draft.ops.length === 0
      ? "There is nothing to publish."
      : view.errors.length > 0
        ? `${view.errors.length} change${view.errors.length === 1 ? " cannot" : "s cannot"} be applied any more. Remove ${view.errors.length === 1 ? "it" : "them"} to publish.`
        : view.problems.length > 0
          ? `More than ${capText} would be on at once from ${fmt.time(view.problems[0].startMs)}. Shorten or move a window, or raise the capacity.`
          : null;

  const footer = (
    <>
      {reason !== null && <Message error={reason} />}
      <Message error={error} />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          className="min-w-0 flex-1"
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
              setNoteOpen(false);
              setError(null);
              onClose();
            } else setError(r.error);
          }}
        >
          <SendIcon />
          {`Publish ${n} change${n === 1 ? "" : "s"}`}
        </Button>
        <Button variant="outline" onClick={onClose}>
          Keep editing
        </Button>
      </div>
    </>
  );

  return (
    <Sheet open={open} onClose={onClose} title="Ready to publish?" wide footer={footer}>
      <p className="t-small text-muted">
        {countText}. Farmers see this as soon as you publish. Recorded under your name, {user.name}.
      </p>

      <ul className="flex flex-col gap-3">
        {summary.groups.map((g) => {
          const idx = feederIds.indexOf(g.feederId);
          return (
            <li key={g.feederId} className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-line p-3">
              <div className="flex min-w-0 items-center gap-2">
                <span aria-hidden="true" className={`h-3 w-3 shrink-0 rounded-sm feeder-fill-${idx % 4}`} />
                <span className="t-row min-w-0 flex-1 break-words text-ink">{feederLabel(snapshot, g.feederId)}</span>
                <span className={`t-label shrink-0 rounded-md px-[7px] py-[5px] tabular-nums ${g.balance === 0 ? "bg-soft text-muted" : "bg-ink text-on-ink"}`}>{balanceWords(g.balance)}</span>
              </div>
              {g.trimmedOnly ? (
                <p className="t-small text-muted">Gives up some power to keep within {capText} at a time.</p>
              ) : (
                <ul className="flex flex-col">
                  {g.lines.map((line) => (
                    <ChangeRow key={line.opId} line={line} onRemove={() => remove(line)} />
                  ))}
                </ul>
              )}
            </li>
          );
        })}
        {summary.permits.length > 0 && (
          <li className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-line p-3">
            <span className="t-row text-ink">Permits</span>
            <ul className="flex flex-col">
              {summary.permits.map((line) => (
                <ChangeRow key={line.opId} line={line} onRemove={() => remove(line)} />
              ))}
            </ul>
          </li>
        )}
      </ul>

      {view.existingProblems.length > 0 && (
        <p className="t-small text-muted">The published schedule already has more than {capText} on at once from {fmt.time(view.existingProblems[0].startMs)}. That does not block this publish.</p>
      )}

      {noteOpen ? (
        <TextField label="Note for the history" value={note} onChange={setNote} placeholder="For example: pole repair on canal road" />
      ) : (
        <button type="button" onClick={() => setNoteOpen(true)} className="t-control min-h-11 w-fit rounded-lg px-1 text-ink underline underline-offset-4 hover:text-muted">
          Add a note for the history
        </button>
      )}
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
  const { substationId, draft, view, snapshot, nowMs, fmt } = useDraftView();
  const status = useSyncStatus();
  const [open, setOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  // Same count as the publish dialog: a chain of moves of one window is one change.
  const n =
    view === null || nowMs === null || draft.ops.length === 0
      ? draft.ops.length
      : (() => {
          const sum = summarizeDraft({
            ops: draft.ops,
            errors: view.errors,
            changes: view.changes,
            feederIds: Object.keys(snapshot.state.feeders),
            permits: view.published.permits,
            fmt,
            todayStartMs: Math.floor(nowMs / 86_400_000) * 86_400_000,
          });
          return sum.groups.reduce((t, g) => t + g.lines.length, 0) + sum.permits.length;
        })();
  const canRedo = draft.redo.length > 0;
  // Buttons follow the raw draft, so steps that cancel out can still be undone or discarded.
  const hasOps = draft.ops.length > 0;
  const active = hasOps || canRedo;
  const bad = view !== null && (view.errors.length > 0 || view.problems.length > 0);

  return (
    <div role="region" aria-label="Draft" className="sticky top-0 z-30 flex min-h-[61px] flex-wrap items-center gap-2 border-b border-line bg-panel px-5 py-2 md:px-10">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 overflow-hidden">
        <Pill tone={n === 0 ? "muted" : "soft"}>
          {n === 0 ? (
            hasOps ? "Draft has no net change" : "Everything is published"
          ) : (
            <>
              <span className="md:hidden">Draft: {n}</span>
              <span className="hidden md:inline">{`Draft: ${n} change${n === 1 ? "" : "s"}, not published`}</span>
            </>
          )}
        </Pill>
        {bad && <Pill>Needs attention</Pill>}
        <StatusText status={status} />
      </div>
      {active && (
        <div className="flex items-center gap-2">
          <IconButton label="Undo" disabled={!hasOps} onClick={() => undoDraft(substationId)}>
            <UndoIcon />
          </IconButton>
          <IconButton label="Redo" disabled={!canRedo} onClick={() => redoDraft(substationId)}>
            <RedoIcon />
          </IconButton>
          {hasOps &&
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
          {hasOps && (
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
