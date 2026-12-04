"use client";

import { useId, useState, type ChangeEvent, type ReactNode } from "react";
import { ChevronDownIcon } from "@/components/icons/mono";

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
        <div className="relative min-w-0">
          <select
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="t-control min-h-11 w-full min-w-0 cursor-pointer appearance-none rounded-[10px] border border-line bg-panel py-[10px] pr-11 pl-3 text-ink outline-none hover:border-ink focus:border-ink"
          >
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {/* Our own chevron, centred, instead of the browser's arrow. */}
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-ink">
            <ChevronDownIcon />
          </span>
        </div>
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

/** One choice out of a few, as a row of buttons (a radio group). Faster than a dropdown on touch screens. */
export function SegmentedField<T extends string>({
  label,
  value,
  onChange,
  options,
  hint,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<{ value: T; label: string; detail?: string }>;
  hint?: string;
}) {
  const id = useId();
  return (
    <div role="radiogroup" aria-labelledby={id} className="flex min-w-0 flex-col gap-1.5">
      <p id={id} className="t-control text-ink">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.value)}
              className={`flex min-h-11 min-w-0 flex-col items-start justify-center rounded-[10px] border px-3 py-2 text-left ${
                on ? "border-ink bg-ink text-on-ink" : "border-line bg-panel text-ink hover:border-ink"
              }`}
            >
              <span className="t-control">{o.label}</span>
              {o.detail !== undefined && <span className={`text-xs leading-4 ${on ? "opacity-80" : "text-muted"}`}>{o.detail}</span>}
            </button>
          );
        })}
      </div>
      {hint !== undefined && <p className="t-small text-muted">{hint}</p>}
    </div>
  );
}

/**
 * A time chosen with quick presets ("Now", "+1 h") or an exact date and time.
 * Presets are offsets in minutes from `baseMs` (now, or the start time for an end time).
 */
export function QuickTimeField({
  label,
  valueMs,
  onChange,
  baseMs,
  presets,
  hint,
  describe,
}: {
  label: string;
  valueMs: number;
  onChange: (ms: number) => void;
  baseMs: number;
  presets: ReadonlyArray<{ label: string; minutes: number }>;
  hint?: string;
  /** Text of the chosen time, shown under the presets. */
  describe: (ms: number) => string;
}) {
  const id = useId();
  const matching = presets.find((p) => baseMs + p.minutes * 60_000 === valueMs);
  const [custom, setCustom] = useState(false);
  const showCustom = custom || (matching === undefined && Number.isFinite(valueMs));
  return (
    <div role="group" aria-labelledby={id} className="flex min-w-0 flex-col gap-1.5">
      <p id={id} className="t-control text-ink">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {presets.map((p) => {
          const on = !custom && matching === p;
          return (
            <button
              key={p.label}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setCustom(false);
                onChange(baseMs + p.minutes * 60_000);
              }}
              className={`t-control min-h-11 rounded-[10px] border px-3 ${on ? "border-ink bg-ink text-on-ink" : "border-line bg-panel text-ink hover:border-ink"}`}
            >
              {p.label}
            </button>
          );
        })}
        <button
          type="button"
          aria-pressed={showCustom}
          onClick={() => setCustom(true)}
          className={`t-control min-h-11 rounded-[10px] border px-3 ${showCustom ? "border-ink bg-ink text-on-ink" : "border-line bg-panel text-ink hover:border-ink"}`}
        >
          Pick time
        </button>
      </div>
      {showCustom ? (
        <input
          type="datetime-local"
          aria-label={`${label}, exact date and time`}
          value={toLocalInput(valueMs)}
          onChange={(e) => onChange(fromLocalInput(e.target.value))}
          className={`${INPUT_CLASS} tabular-nums`}
        />
      ) : (
        <p className="t-small tabular-nums text-muted">{Number.isFinite(valueMs) ? describe(valueMs) : ""}</p>
      )}
      {hint !== undefined && <p className="t-small text-muted">{hint}</p>}
    </div>
  );
}
