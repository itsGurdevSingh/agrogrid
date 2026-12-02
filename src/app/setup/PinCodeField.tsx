"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { normalizePinCode, validatePinCode } from "@/lib/pincode";
import { SEED_SUBSTATIONS } from "@/lib/seed";
import type { DemoSubstation } from "@/lib/types";
import { pinLookupClient } from "@/services/pincode";

/** A Village the Farmer picked from the PIN_Code results. */
export interface PinVillageSelection {
  pinCode: string;
  /** A Seed_Data village id, or a post office name from the live lookup. */
  villageRef: string;
}

export interface PinCodeFieldProps {
  onSelect: (selection: PinVillageSelection) => void;
  substations?: readonly DemoSubstation[];
}

interface ResultView {
  pinCode: string;
  district: string;
  state: string | null;
  villages: { ref: string; label: string }[];
  fallback: boolean;
}

type Phase = "idle" | "loading" | "done" | "not-found";

/** PIN_Code entry with explicit submit, lookup progress, and a tappable village list. */
export function PinCodeField({ onSelect, substations = SEED_SUBSTATIONS }: PinCodeFieldProps) {
  const { t, lang } = useLanguage();
  const inputId = useId();
  const errorId = useId();
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [view, setView] = useState<ResultView | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const handleChange = (e: ChangeEvent<HTMLInputElement>): void => {
    setValue(normalizePinCode(e.target.value).slice(0, 6));
    setInvalid(false);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (phase === "loading") return;
    const pin = normalizePinCode(value);
    if (!validatePinCode(pin)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setPhase("loading");
    setView(null);
    const outcome = await pinLookupClient.lookup(pin, substations);
    if (!mounted.current) return;
    if (outcome.kind === "in-progress") return;
    if (outcome.kind === "not-found") {
      setPhase("not-found");
      return;
    }
    if (outcome.kind === "result") {
      setView({
        pinCode: pin,
        district: outcome.result.district,
        state: outcome.result.state,
        villages: outcome.result.villages.map((name) => ({ ref: name, label: name })),
        fallback: false,
      });
    } else {
      setView({
        pinCode: pin,
        district: outcome.district,
        state: null,
        villages: outcome.villages.map((v) => ({ ref: v.id, label: v.name[lang] })),
        fallback: true,
      });
    }
    setPhase("done");
  };

  const loading = phase === "loading";

  return (
    <div className="min-w-0 space-y-4">
      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        noValidate
        className="space-y-2"
      >
        <label htmlFor={inputId} className="block text-sm text-muted">
          {t("setup.pin.label")}
        </label>
        <div className="flex min-w-0 gap-2">
          <input
            id={inputId}
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={12}
            value={value}
            onChange={handleChange}
            aria-invalid={invalid}
            aria-describedby={invalid ? errorId : undefined}
            className="min-h-12 min-w-0 flex-1 rounded-lg border border-border bg-surface-2 px-3 text-[15px] tabular-nums text-foreground"
          />
          <button
            type="submit"
            disabled={loading}
            aria-disabled={loading}
            className="min-h-12 min-w-[44px] rounded-lg bg-primary px-5 text-[15px] font-semibold text-on-primary disabled:opacity-60"
          >
            {t("setup.pin.find")}
          </button>
        </div>
        {invalid && (
          <p id={errorId} role="alert" className="break-words text-sm text-foreground">
            {t("setup.pin.invalid")}
          </p>
        )}
      </form>

      <div aria-live="polite" className="min-w-0 space-y-4">
        {loading && <p className="text-sm text-muted">{t("setup.pin.progress")}</p>}
        {phase === "not-found" && (
          <p className="break-words text-sm text-foreground">{t("setup.pin.notFound")}</p>
        )}
        {phase === "done" && view && (
          <div className="min-w-0 space-y-3">
            {view.fallback && (
              <p className="break-words text-sm text-muted">{t("setup.pin.unavailable")}</p>
            )}
            <p className="break-words text-[15px] text-foreground">
              {view.state ? `${view.district}, ${view.state}` : view.district}
            </p>
            <ul className="space-y-2">
              {view.villages.map((v) => (
                <li key={v.ref}>
                  <button
                    type="button"
                    onClick={() => onSelect({ pinCode: view.pinCode, villageRef: v.ref })}
                    className="min-h-12 w-full min-w-0 break-words rounded-lg border border-border bg-surface px-4 py-3 text-left text-[15px] text-foreground hover:bg-surface-2"
                  >
                    {v.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
