"use client";

import { useState } from "react";
import { PermitSummary } from "@/components/staff/permit-ui";
import { fileToDataUrl } from "@/components/staff/permit-ui";
import { Message, Section, SelectField, TextAreaField, TextField, Field, INPUT_CLASS } from "@/components/staff/forms";
import { useDraftView } from "@/components/staff/useDraftView";
import { Button } from "@/components/ui/Button";
import { PageHeading } from "@/components/ui/Layout";
import type { Evidence, Permit } from "@/lib/permits";

/** Close a permit the lineman has not confirmed: the operator attaches the application or writes a letter. */
function OverrideForm({ permit, onDone }: { permit: Permit; onDone: () => void }) {
  const { user, add } = useDraftView();
  const [kind, setKind] = useState<"IMAGE" | "LETTER">("IMAGE");
  const [letter, setLetter] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (user === null) return;
    const evidence: Evidence | undefined =
      kind === "IMAGE" ? (image === null ? undefined : { kind: "IMAGE", imageDataUrl: image }) : { kind: "LETTER", letter };
    if (evidence === undefined || (evidence.kind === "LETTER" && evidence.letter.trim().length < 20)) {
      setError(evidence === undefined ? "Attach the application image or write a letter" : "The letter must be at least 20 characters");
      return;
    }
    add({ kind: "PERMIT_CLOSE", permitId: permit.id, evidence });
    onDone();
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-soft p-3.5">
      <p className="t-small text-ink">
        The lineman has not confirmed. If you revoke now you take responsibility, and this is recorded under your name ({user?.name}).
      </p>
      <SelectField
        label="Proof"
        value={kind}
        onChange={(v) => setKind(v === "LETTER" ? "LETTER" : "IMAGE")}
        options={[
          { value: "IMAGE", label: "Attach the application image" },
          { value: "LETTER", label: "Write a letter" },
        ]}
      />
      {kind === "IMAGE" ? (
        <Field label="Application image" hint="A photo of the signed application.">
          {(id) => (
            <input
              id={id}
              type="file"
              accept="image/*"
              className={INPUT_CLASS}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file === undefined) return;
                try {
                  setImage(await fileToDataUrl(file));
                  setError(null);
                } catch (err) {
                  setImage(null);
                  setError(err instanceof Error ? err.message : "The image could not be used");
                }
              }}
            />
          )}
        </Field>
      ) : (
        <TextAreaField label="Letter" value={letter} onChange={setLetter} hint="Say why the lineman could not confirm and how you know the work is finished." />
      )}
      {image !== null && kind === "IMAGE" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="Chosen application" className="max-h-40 w-fit max-w-full rounded-lg border border-line" />
      )}
      <Message error={error} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={submit}>Add to draft: revoke and take responsibility</Button>
        <Button variant="outline" onClick={onDone}>
          Back
        </Button>
      </div>
    </div>
  );
}

function Actions({ permit }: { permit: Permit }) {
  const { user, add } = useDraftView();
  const [mode, setMode] = useState<"none" | "reject" | "override">("none");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (user === null) return null;

  if (permit.status === "REQUESTED") {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => add({ kind: "PERMIT_APPROVE", permitId: permit.id })}>Approve (draft)</Button>
          <Button variant="outline" onClick={() => setMode(mode === "reject" ? "none" : "reject")}>
            Reject
          </Button>
        </div>
        {mode === "reject" && (
          <div className="flex flex-col gap-3">
            <TextField label="Reason for rejecting" value={reason} onChange={setReason} />
            <Button
              variant="outline"
              className="w-fit"
              onClick={() => {
                if (reason.trim() === "") setError("Write the reason for rejecting");
                else add({ kind: "PERMIT_REJECT", permitId: permit.id, reason: reason.trim() });
              }}
            >
              Confirm rejection
            </Button>
          </div>
        )}
        <Message error={error} />
      </div>
    );
  }
  if (permit.status === "WORK_DONE") {
    return (
      <div className="flex flex-col gap-2">
        <Button className="w-fit" onClick={() => add({ kind: "PERMIT_CLOSE", permitId: permit.id })}>
          Revoke permit (draft)
        </Button>
        <Message error={error} />
      </div>
    );
  }
  if (permit.status === "APPROVED") {
    return mode === "override" ? (
      <OverrideForm permit={permit} onDone={() => setMode("none")} />
    ) : (
      <div className="flex flex-col gap-2">
        <p className="t-small text-muted">Waiting for the lineman to confirm the work with their PIN.</p>
        <Button variant="outline" className="w-fit" onClick={() => setMode("override")}>
          Lineman cannot confirm
        </Button>
      </div>
    );
  }
  return null;
}

/** Operator permits: approve requests, revoke finished work, close with proof when the lineman cannot confirm. */
export function OperatorPermits() {
  const { snapshot, nowMs, fmt, view } = useDraftView();
  if (nowMs === null || view === null) {
    return (
      <p role="status" className="t-small text-muted">
        Loading...
      </p>
    );
  }
  const published = JSON.stringify(view.published.permits);
  const list = (statuses: Permit["status"][]) => view.world.permits.filter((p) => statuses.includes(p.status)).slice().reverse();
  const groups: Array<{ title: string; hint?: string; items: Permit[]; empty: string }> = [
    { title: "To approve", items: list(["REQUESTED"]), empty: "No requests waiting." },
    { title: "Ready to revoke", hint: "The lineman confirmed the work is finished.", items: list(["WORK_DONE"]), empty: "Nothing waiting for you." },
    { title: "In progress", items: list(["APPROVED"]), empty: "No approved permits." },
    { title: "History", items: list(["CLOSED", "REJECTED", "CANCELLED"]), empty: "Nothing closed yet." },
  ];
  return (
    <>
      <PageHeading
        eyebrow="OPERATOR"
        title="Permits"
        subtitle="Work near the lines. Your approvals go to the draft; approved permits show farmers a Permit work cut after you publish. Power returns when you revoke, after the lineman confirms."
      />
      {groups.map((g) => (
        <Section key={g.title} title={g.title} {...(g.hint === undefined ? {} : { hint: g.hint })}>
          {g.items.length === 0 ? (
            <p className="t-small text-muted">{g.empty}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {g.items.map((p) => (
                <li key={p.id} className="flex min-w-0 flex-col gap-3 py-4">
                  <PermitSummary permit={p} snapshot={snapshot} fmt={fmt} nowMs={nowMs} />
                  {!published.includes(JSON.stringify(p)) && <p className="t-small text-muted">Draft, not published yet. The permit above shows its state after publishing.</p>}
                  <Actions permit={p} />
                </li>
              ))}
            </ul>
          )}
        </Section>
      ))}
    </>
  );
}
