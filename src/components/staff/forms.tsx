"use client";

import { useId, useState, type ChangeEvent, type ReactNode } from "react";

export const INPUT_CLASS =
  "t-small min-h-11 w-full min-w-0 rounded-[10px] border border-transparent bg-soft px-3 py-[11px] text-ink outline-none placeholder:text-muted focus:border-ink";

/** Label above one control. The control gets the id through the render prop. */
export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="t-control text-ink">
        {label}
      </label>
      {children(id)}
      {hint !== undefined && <p className="t-small text-muted">{hint}</p>}
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  hint,
  placeholder,
  type = "text",
  inputMode,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  placeholder?: string;
  type?: "text" | "password" | "number";
  inputMode?: "numeric" | "text";
  maxLength?: number;
}) {
  return (
    <Field label={label} {...(hint === undefined ? {} : { hint })}>
      {(id) => (
        <input
          id={id}
          type={type}
          value={value}
          inputMode={inputMode}
          maxLength={maxLength}
          placeholder={placeholder}
          autoComplete="off"
          onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
          className={INPUT_CLASS}
        />
      )}
    </Field>
  );
}

export function TextAreaField({
  label,
  value,
  onChange,
  hint,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  rows?: number;
}) {
  return (
    <Field label={label} {...(hint === undefined ? {} : { hint })}>
      {(id) => (
        <textarea
          id={id}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${INPUT_CLASS} resize-y`}
        />
      )}
    </Field>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<{ value: string; label: string }>;
  hint?: string;
}) {
  return (
    <Field label={label} {...(hint === undefined ? {} : { hint })}>
      {(id) => (
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={INPUT_CLASS}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

/** `datetime-local` text for an instant. Staff screens use the same wall clock as the schedule (UTC offset 0). */
export function toLocalInput(ms: number): string {
  return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 16) : "";
}

export function fromLocalInput(value: string): number {
  return value === "" ? Number.NaN : new Date(`${value}:00Z`).getTime();
}

/** A date-and-time picker bound to epoch ms (NaN while empty). */
export function DateTimeField({
  label,
  valueMs,
  onChange,
  hint,
}: {
  label: string;
  valueMs: number;
  onChange: (ms: number) => void;
  hint?: string;
}) {
  const [text, setText] = useState(toLocalInput(valueMs));
  const [lastMs, setLastMs] = useState(valueMs);
  // Follow outside changes (for example a form reset), not our own typing.
  if (!Object.is(valueMs, lastMs)) {
    setLastMs(valueMs);
    if (!Object.is(fromLocalInput(text), valueMs)) setText(toLocalInput(valueMs));
  }
  return (
    <Field label={label} {...(hint === undefined ? {} : { hint })}>
      {(id) => (
        <input
          id={id}
          type="datetime-local"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const ms = fromLocalInput(e.target.value);
            setLastMs(ms);
            onChange(ms);
          }}
          className={`${INPUT_CLASS} tabular-nums`}
        />
      )}
    </Field>
  );
}

/** Shows the result of an action: an error in words, or a short confirmation. */
export function Message({ error, done }: { error?: string | null; done?: string | null }) {
  if (error) {
    return (
      <p role="alert" className="t-small break-words text-ink">
        <span className="t-label mr-2 rounded-md bg-soft px-[7px] py-[5px]">Problem</span>
        {error}
      </p>
    );
  }
  if (done) {
    return (
      <p role="status" className="t-small break-words text-muted">
        {done}
      </p>
    );
  }
  return null;
}

/** Bordered section with a heading, used on every staff page. */
export function Section({
  title,
  hint,
  children,
  id,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  id?: string;
}) {
  const hid = useId();
  return (
    <section id={id} aria-labelledby={hid} className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-panel p-[18px]">
      <div className="flex flex-col gap-1">
        <h2 id={hid} className="t-section break-words text-ink">
          {title}
        </h2>
        {hint !== undefined && <p className="t-small text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}
