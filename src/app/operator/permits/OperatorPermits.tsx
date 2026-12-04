"use client";

import { useState } from "react";
import { Pending } from "@/components/staff/Pending";
import { PermitSummary, fileToDataUrl } from "@/components/staff/permit-ui";
import { Field, INPUT_CLASS, Message, SegmentedField, TextAreaField, TextField } from "@/components/staff/forms";
import { useDraftView } from "@/components/staff/useDraftView";
import { Button } from "@/components/ui/Button";
import { PageHeading } from "@/components/ui/Layout";
import type { DraftOp } from "@/lib/draft";
import type { Evidence, Permit } from "@/lib/permits";

type PermitOp = Extract<DraftOp, { kind: "PERMIT_APPROVE" | "PERMIT_REJECT" | "PERMIT_CLOSE" }>;
type Tab = "approve" | "revoke" | "progress" | "history";

/** Close a permit the lineman has not confirmed: the operator attaches the application or writes a letter. */
function OverrideForm({ permit, onDone }: { permit: Permit; onDone: () => void }) {
  const { user, add } = useDraftView();
  const [kind, setKind] = useState<"IMAGE" | "LETTER">("IMAGE");
  const [letter, setLetter] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (user === null) return;
    const evidence: Evidence | undefined =
      kind === "IMAGE" ? (image === null ? undefined : { kind: "IMAGE", imageDataUrl: image }) : { kind: "LETTER", letter };
    if (evidence === undefined) return setError("Attach a photo of the application first");
    if (evidence.kind === "LETTER" && evidence.letter.trim().length < 20) return setError("Write at least 20 characters in the letter");
    add({ kind: "PERMIT_CLOSE", permitId: permit.id, evidence });
    onDone();
  };

  return (
    <div className="rise-in flex flex-col gap-4 rounded-[10px] bg-soft p-3.5">
      <p className="t-small text-ink">The lineman has not confirmed. If you revoke now you take responsibility, and it is recorded under your name ({user?.name}).</p>
      <SegmentedField
        label="Proof"
        value={kind}
        onChange={setKind}
        options={[
          { value: "IMAGE", label: "Photo of the application" },
          { value: "LETTER", label: "Write a letter" },
        ]}
      />
      {kind === "IMAGE" ? (
        <Field label="Application photo" hint="A clear photo of the signed application.">
          {(id) => (
            <input
              id={id}
              type="file"
              accept="image/*"
              className={`${INPUT_CLASS} file:mr-3 file:rounded-md file:border-0 file:bg-panel file:px-3 file:py-1.5 file:text-ink`}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file === undefined) return;
                setReading(true);
                try {
                  setImage(await fileToDataUrl(file));
                  setError(null);
                } catch (err) {
                  setImage(null);
                  setError(err instanceof Error ? err.message : "The photo could not be used");
                }
                setReading(false);
              }}
            />
          )}
        </Field>
      ) : (
        <TextAreaField label="Letter" value={letter} onChange={setLetter} hint="Why the lineman could not confirm, and how you know the work is finished." />
      )}
      {image !== null && kind === "IMAGE" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="Chosen application" className="max-h-40 w-fit max-w-full rounded-lg border border-line" />
      )}
      <Message error={error} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={submit} loading={reading} loadingText="Reading photo...">
          Revoke and take responsibility
        </Button>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/** The actions of one permit, as buttons that open a small panel on the card. */
function Actions({ permit, nowMs }: { permit: Permit; nowMs: number }) {
  const { add } = useDraftView();
  const [panel, setPanel] = useState<"none" | "reject" | "override">("none");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (permit.status === "REQUESTED") {
    return panel === "reject" ? (
      <div className="rise-in flex flex-col gap-3 rounded-[10px] bg-soft p-3.5">
        <TextField label="Why is it rejected?" value={reason} onChange={setReason} placeholder="For example: the line is needed for irrigation that day" />
        <Message error={error} />
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              if (reason.trim() === "") return setError("Write the reason, so the lineman knows");
              add({ kind: "PERMIT_REJECT", permitId: permit.id, reason: reason.trim() });
              setPanel("none");
            }}
          >
            Reject
          </Button>
          <Button variant="outline" onClick={() => setPanel("none")}>
            Cancel
          </Button>
        </div>
      </div>
    ) : (
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => add({ kind: "PERMIT_APPROVE", permitId: permit.id })}>Approve</Button>
        <Button variant="outline" onClick={() => setPanel("reject")}>
          Reject
        </Button>
      </div>
    );
  }
  if (permit.status === "WORK_DONE") {
    return (
      <Button className="w-fit" onClick={() => add({ kind: "PERMIT_CLOSE", permitId: permit.id })}>
        Revoke, power returns
      </Button>
    );
  }
  if (permit.status === "APPROVED") {
    if (panel === "override") return <OverrideForm permit={permit} onDone={() => setPanel("none")} />;
    return (
      <div className="flex flex-col gap-2">
        <p className="t-small text-muted">{nowMs < permit.startMs ? "Work has not started yet." : "Waiting for the lineman to confirm with their PIN."}</p>
        <Button variant="outline" className="w-fit" onClick={() => setPanel("override")}>
          Lineman cannot confirm
        </Button>
      </div>
    );
  }
  return null;
}

const PENDING_TEXT: Record<PermitOp["kind"], string> = {
  PERMIT_APPROVE: "Will be approved when you publish",
  PERMIT_REJECT: "Will be rejected when you publish",
  PERMIT_CLOSE: "Will be revoked when you publish; power returns",
};

function PermitCard({ permit, pending, isNew, nowMs }: { permit: Permit; pending: PermitOp[]; isNew: string | undefined; nowMs: number }) {
  const { snapshot, fmt } = useDraftView();
  const busy = pending.length > 0;
  return (
    <li className={`flex min-w-0 flex-col gap-3 rounded-xl border bg-panel p-4 md:p-5 ${busy || isNew !== undefined ? "border-dashed border-ink" : "border-line"}`}>
      <PermitSummary permit={permit} snapshot={snapshot} fmt={fmt} nowMs={nowMs} />
      {isNew !== undefined && <Pending opId={isNew} text="New permit, not published yet" />}
      {pending.map((p) => (
        <Pending key={p.id} opId={p.id} text={PENDING_TEXT[p.kind]} />
      ))}
      {!busy && isNew === undefined && <Actions permit={permit} nowMs={nowMs} />}
    </li>
  );
}

/** Operator permits as tabs: to approve, ready to revoke, in progress, history. Decisions go to the draft. */
export function OperatorPermits() {
  const { nowMs, view, draft } = useDraftView();
  const [chosen, setChosen] = useState<Tab | null>(null);
  if (nowMs === null || view === null) {
    return (
      <p role="status" className="t-small text-muted">
        Loading...
      </p>
    );
  }
  const permitOps = draft.ops.filter((o): o is PermitOp => o.kind === "PERMIT_APPROVE" || o.kind === "PERMIT_REJECT" || o.kind === "PERMIT_CLOSE");
  const created = draft.ops.filter((o): o is Extract<DraftOp, { kind: "PERMIT_CREATE" }> => o.kind === "PERMIT_CREATE");
  // Cards show the published permit; permits made in this draft come from the draft world.
  const publishedIds = new Set(view.published.permits.map((p) => p.id));
  const fresh = view.world.permits.filter((p) => !publishedIds.has(p.id));
  const all = [...view.published.permits, ...fresh];
  const by = (statuses: Permit["status"][]) => all.filter((p) => statuses.includes(p.status)).slice().reverse();
  const tabs: Array<{ id: Tab; label: string; items: Permit[]; empty: string; hint?: string }> = [
    { id: "approve", label: "To approve", items: by(["REQUESTED"]), empty: "No requests are waiting." },
    { id: "revoke", label: "Ready to revoke", items: by(["WORK_DONE"]), empty: "No lineman has finished work yet.", hint: "The lineman confirmed the work is finished." },
    { id: "progress", label: "In progress", items: by(["APPROVED"]), empty: "No approved permits." },
    { id: "history", label: "History", items: by(["CLOSED", "REJECTED", "CANCELLED"]), empty: "Nothing closed yet." },
  ];
  const tab = chosen ?? tabs.find((t) => t.id !== "history" && t.items.length > 0)?.id ?? "approve";
  const current = tabs.find((t) => t.id === tab) ?? tabs[0];

  return (
    <>
      <PageHeading eyebrow="OPERATOR" title="Permits" subtitle="Work near the lines. Approved permits show farmers Permit work after you publish." />
      <div role="tablist" aria-label="Permits" className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={t.id === tab}
            onClick={() => setChosen(t.id)}
            className={`t-control inline-flex min-h-11 items-center gap-2 rounded-lg px-3 ${t.id === tab ? "bg-ink text-on-ink" : "bg-soft text-ink hover:bg-line"}`}
          >
            {t.label}
            {t.id !== "history" && (
              <span className={`min-w-6 rounded-full px-1.5 text-center text-xs leading-5 tabular-nums ${t.id === tab ? "bg-on-ink text-ink" : "bg-panel text-ink"}`}>{t.items.length}</span>
            )}
          </button>
        ))}
      </div>
      <section role="tabpanel" aria-label={current.label} className="flex min-w-0 flex-col gap-3">
        {current.hint !== undefined && <p className="t-small text-muted">{current.hint}</p>}
        {current.items.length === 0 ? (
          <p className="t-small rounded-xl border border-line bg-panel p-4 text-muted md:p-5">{current.empty}</p>
        ) : (
          <ul className="grid min-w-0 gap-4 lg:grid-cols-2">
            {current.items.map((p) => (
              <PermitCard
                key={p.id}
                permit={p}
                nowMs={nowMs}
                pending={permitOps.filter((o) => o.permitId === p.id)}
                isNew={fresh.includes(p) ? created.find((c) => `P-${c.id}` === p.id)?.id : undefined}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
