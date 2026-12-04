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
import { localDayStart } from "@/lib/schedule-engine";
import { Message, TextField } from "./forms";
import { summarizeDraft, type ChangeKind, type ChangeLine } from "./publish-summary";
import { feederLabel } from "./useStaff";
import { useDraftView } from "./useDraftView";

function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribeSyncMode, getSyncStatus, getServerSyncStatus);
}

const KIND_TAG: Record<ChangeKind, string> = { Supply: "Power", Fault: "Fault", Cut: "Cut", Permit: "Permit" };

/** One change on one line: a small kind tag, the change, and a light remove icon. */
function ChangeRow({ line, onRemove }: { line: ChangeLine; onRemove: () => void }) {
  return (
    <li className="flex min-w-0 items-center gap-2">
      <span className="w-11 shrink-0 text-xs leading-4 font-semibold text-muted uppercase">{KIND_TAG[line.kind]}</span>
      <span className="t-small min-w-0 flex-1 break-words tabular-nums text-ink">
        {line.text}
        {line.error !== undefined && <span className="block text-muted">Cannot be applied: {line.error}</span>}
      </span>
      <button
        type="button"
        aria-label={`Remove from draft: ${line.text}`}
        title="Remove from draft"
        onClick={onRemove}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-soft hover:text-ink"
      >
        <TrashIcon size={17} />
      </button>
    </li>
  );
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
    todayStartMs: localDayStart(nowMs),
  });
  // Count what the operator sees: a chain of moves of one window is one change.
  const n = summary.groups.reduce((sum, g) => sum + g.lines.length, 0) + summary.permits.length;
  const remove = (line: ChangeLine) => {
    for (const id of line.opIds) removeDraftOp(substationId, id);
    notify("done", "Removed from draft", { detail: line.text });
  };
  /** Balance effect in words: "owed 1 h" or "got 30 min extra". */
  const balanceWords = (m: number): string => (m > 0 ? `owed ${fmt.duration(m)}` : `got ${fmt.duration(-m)} extra`);

  // Say exactly why Publish cannot be pressed.
  const reason =
    draft.ops.length === 0
      ? "There is nothing to publish."
      : view.errors.length > 0
        ? "Some changes no longer apply (marked above). Remove them to publish."
        : view.problems.length > 0
          ? `Too many feeders on at once from ${fmt.time(view.problems[0].startMs)}. Move or shorten a window, or raise the capacity.`
          : null;

  const footer = (
    <>
      {reason !== null && <Message error={reason} />}
      <Message error={error} />
      <p className="t-small text-muted">Farmers see this right away. Saved under your name, {user.name}.</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          className="min-w-0 flex-1"
          data-autofocus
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
      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
        {summary.groups.map((g) => {
          const idx = feederIds.indexOf(g.feederId);
          return (
            <li key={g.feederId} className="flex min-w-0 flex-col gap-0.5 py-2 pr-1 pl-3">
              <div className="flex min-h-7 min-w-0 items-center gap-2">
                <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-sm feeder-fill-${idx % 4}`} />
                <span className="t-control min-w-0 flex-1 break-words text-ink">{feederLabel(snapshot, g.feederId)}</span>
                {g.balance !== 0 && <span className="mr-2 shrink-0 rounded-md bg-soft px-2 py-0.5 text-xs leading-5 font-semibold tabular-nums text-ink">{balanceWords(g.balance)}</span>}
              </div>
              {g.trimmedOnly ? (
                <p className="t-small pb-1 pl-[18px] text-muted">Gives up time so only {capText} runs at once</p>
              ) : (
                <ul className="flex flex-col pl-[18px]">
                  {g.lines.map((line) => (
                    <ChangeRow key={line.opId} line={line} onRemove={() => remove(line)} />
                  ))}
                </ul>
              )}
            </li>
          );
        })}
        {summary.permits.length > 0 && (
          <li className="flex min-w-0 flex-col gap-0.5 py-2 pr-1 pl-3">
            <span className="t-control min-h-7 leading-7 text-ink">Permits</span>
            <ul className="flex flex-col pl-[18px]">
              {summary.permits.map((line) => (
                <ChangeRow key={line.opId} line={line} onRemove={() => remove(line)} />
              ))}
            </ul>
          </li>
        )}
      </ul>

      {view.existingProblems.length > 0 && (
        <p className="t-small text-muted">Note: the live schedule already runs more than {capText} at once from {fmt.time(view.existingProblems[0].startMs)}. It does not block this.</p>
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
            todayStartMs: localDayStart(nowMs),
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
