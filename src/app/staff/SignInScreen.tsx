"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ChoiceRow } from "@/components/area/ChoiceRow";
import { Message, SelectField, TextField } from "@/components/staff/forms";
import { StaffBrand } from "@/components/staff/StaffShell";
import { useStaff } from "@/components/staff/useStaff";
import { SectionHeading } from "@/components/ui/Layout";
import { SEED_SUBSTATIONS } from "@/lib/seed";
import { getAreaSelection, setAreaSelection } from "@/store/areaStore";
import { signIn } from "@/store/staffApi";

/** Sign in for operators and linemen: pick the substation and yourself, then enter your PIN. */
export function SignInScreen() {
  const router = useRouter();
  const { substationId, ops, nowMs } = useStaff();
  const [userId, setUserId] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const chosen = ops.users.find((u) => u.id === userId) ?? null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (chosen === null || nowMs === null || busy) return;
    setBusy(true);
    const r = await signIn(substationId, chosen.id, pin, nowMs);
    setBusy(false);
    if (r.ok) {
      // Keep the farmer app on the same substation, so "View farmer app" shows what the farmers see.
      if (getAreaSelection() === null) setAreaSelection({ substationId, pinCode: null, villageRef: null });
      router.replace(chosen.role === "OPERATOR" ? "/operator" : "/lineman");
      return;
    }
    setPin("");
    setError(r.error);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-page">
      <header className="flex items-center justify-between gap-3 border-b border-line bg-panel px-5 py-3 md:px-10 md:py-[15px]">
        <StaffBrand />
        <Link href="/" className="t-control flex min-h-11 items-center rounded-lg bg-soft px-3 text-ink">
          Farmer app
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-6 px-5 pt-8 pb-10">
        <header className="flex flex-col gap-1.5">
          <h1 className="t-title text-ink">Staff sign in</h1>
          <p className="t-small text-muted">Operators and linemen sign in with their own PIN. Every action is recorded under your name.</p>
        </header>
        <form onSubmit={submit} className="flex flex-col gap-5">
          <SelectField
            label="Substation"
            value={substationId}
            onChange={(id) => {
              setAreaSelection({ substationId: id, pinCode: null, villageRef: null });
              setUserId(null);
              setError(null);
            }}
            options={SEED_SUBSTATIONS.map((s) => ({ value: s.id, label: s.name.en }))}
          />
          <section aria-labelledby="who" className="flex flex-col gap-3">
            <SectionHeading id="who">Who are you?</SectionHeading>
            {ops.users.map((u) => (
              <ChoiceRow
                key={u.id}
                title={u.name}
                subtitle={u.role === "OPERATOR" ? "Operator" : "Lineman"}
                selected={u.id === userId}
                onClick={() => {
                  setUserId(u.id);
                  setError(null);
                  setPin("");
                }}
              />
            ))}
          </section>
          {chosen !== null && (
            <>
              <TextField
                label={`PIN for ${chosen.name}`}
                value={pin}
                onChange={(v) => setPin(v.replace(/\D/g, "").slice(0, 4))}
                type="password"
                inputMode="numeric"
                maxLength={4}
                hint="4 digits. Three wrong tries lock sign in for 30 seconds."
              />
              <Message error={error} />
              <button
                type="submit"
                disabled={pin.length !== 4 || nowMs === null || busy}
                className="t-control flex min-h-12 w-full items-center justify-center rounded-lg bg-ink p-3 text-on-ink disabled:opacity-50"
              >
                {busy ? "Signing in..." : "Sign in"}
              </button>
            </>
          )}
        </form>
        <p className="t-small text-muted">
          Demo PINs: operator 1234. Linemen use 1111, 2222, 3333 and 4444 in the order listed. The operator can reset any PIN under People.
        </p>
      </main>
    </div>
  );
}
