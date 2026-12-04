"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ChoiceRow } from "@/components/area/ChoiceRow";
import { Message, SelectField, TextField } from "@/components/staff/forms";
import { StaffBrand } from "@/components/staff/StaffShell";
import { useStaff } from "@/components/staff/useStaff";
import { Button } from "@/components/ui/Button";
import { SectionHeading } from "@/components/ui/Layout";
import { SEED_SUBSTATIONS } from "@/lib/seed";
import { getAreaSelection, setAreaSelection } from "@/store/areaStore";
import { demoSignIn, signIn } from "@/store/staffApi";

/** Sign in for operators and linemen: pick the substation and yourself, then enter your PIN. */
export function SignInScreen() {
  const router = useRouter();
  const { substationId, ops, nowMs } = useStaff();
  const [userId, setUserId] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const chosen = ops.users.find((u) => u.id === userId) ?? null;
  const [demoBusy, setDemoBusy] = useState<"OPERATOR" | "LINEMAN" | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);
  const demoOperator = ops.users.find((u) => u.role === "OPERATOR");
  const demoLineman = ops.users.find((u) => u.role === "LINEMAN");

  const tryDemo = async (role: "OPERATOR" | "LINEMAN") => {
    if (demoBusy !== null) return;
    setDemoBusy(role);
    const r = await demoSignIn(substationId, role);
    setDemoBusy(null);
    if (!r.ok) {
      setDemoError(r.error);
      return;
    }
    if (getAreaSelection() === null) setAreaSelection({ substationId, pinCode: null, villageRef: null });
    router.replace(role === "OPERATOR" ? "/operator" : "/lineman");
  };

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
          <p className="t-small text-muted">For operators and linemen. Every action is recorded under your name.</p>
        </header>
        <SelectField
          label="Substation"
          value={substationId}
          onChange={(id) => {
            setAreaSelection({ substationId: id, pinCode: null, villageRef: null });
            setUserId(null);
            setError(null);
            setDemoError(null);
          }}
          options={SEED_SUBSTATIONS.map((s) => ({ value: s.id, label: s.name.en }))}
        />

        {/* Demo block: one tap, no PIN, for the hackathon demo and judges. */}
        <section aria-labelledby="demo" className="flex flex-col gap-3 rounded-xl border border-dashed border-ink bg-panel p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="t-label rounded-md bg-ink px-[7px] py-[3px] text-on-ink">DEMO</span>
            <h2 id="demo" className="t-section text-ink">
              Try it without a PIN
            </h2>
          </div>
          <p className="t-small text-muted">Opens the app as a demo staff member of this substation. Everything is still recorded under that name.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {([
              ["OPERATOR", "Open as operator", demoOperator?.name ?? "Operator"],
              ["LINEMAN", "Open as lineman", demoLineman?.name ?? "Lineman"],
            ] as const).map(([role, label, who]) => (
              <button
                key={role}
                type="button"
                onClick={() => void tryDemo(role)}
                disabled={demoBusy !== null}
                aria-busy={demoBusy === role || undefined}
                className="flex min-h-14 min-w-0 items-center gap-3 rounded-[10px] bg-ink px-4 py-2.5 text-left text-on-ink hover:opacity-90 disabled:opacity-60"
              >
                {demoBusy === role && <span className="spinner shrink-0" aria-hidden="true" />}
                <span className="flex min-w-0 flex-col">
                  <span className="t-control">{demoBusy === role ? "Opening..." : label}</span>
                  <span className="text-xs leading-4 opacity-80">{who}</span>
                </span>
              </button>
            ))}
          </div>
          <Message error={demoError} />
          <p className="text-xs leading-4 text-muted">Demo PINs, if you use the form below: operator 1234; linemen 1111, 2222, 3333 and 4444 in the order listed.</p>
        </section>

        <div className="flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-line" />
          <span className="t-label text-muted">OR SIGN IN WITH YOUR PIN</span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <form onSubmit={submit} className="flex flex-col gap-5">
          <section aria-labelledby="who" className="flex flex-col gap-3">
            <SectionHeading id="who">Who are you?</SectionHeading>
            {ops.users.map((u) => (
              <ChoiceRow
                key={u.id}
                title={u.name}
                subtitle={u.role === "OPERATOR" ? "Operator" : `Lineman${u.feederIds.length > 0 ? ` \u00b7 ${u.feederIds.length} feeder${u.feederIds.length === 1 ? "" : "s"}` : ""}`}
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
            <div className="rise-in flex flex-col gap-4">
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
              <Button type="submit" className="w-full" disabled={pin.length !== 4 || nowMs === null} loading={busy} loadingText="Signing in...">
                Sign in
              </Button>
            </div>
          )}
        </form>
      </main>
    </div>
  );
}
