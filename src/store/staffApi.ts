/**
 * Staff actions as the screens call them. With a server they run there (so PINs are checked against
 * hashes and every write is authorised); without one they run on the browser copy.
 */
import type { DraftOp } from "@/lib/draft";
import type { StaffUser } from "@/lib/staff-auth";
import type { FaultCategory, FeederId } from "@/lib/types";
import { discardDraft, getDraft } from "./draftStore";
import { resetOps, setStaffSession } from "./opsStore";
import { publishDraft as publishLocal } from "./publish";
import { applyBundle, resolveMode } from "./remoteSync";
import {
  cancelPermitAction as cancelLocal,
  lmConfirmWork as confirmLocal,
  lmReportFault as reportLocal,
  lmRequestPermit as requestLocal,
  opResetPin as resetPinLocal,
  signIn as signInLocal,
  type ActionResult,
  type SignInResult,
} from "./staffActions";

type Bundle = Parameters<typeof applyBundle>[1];

async function callAction(substationId: string, action: Record<string, unknown>): Promise<ActionResult> {
  try {
    const res = await fetch("/api/staff/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ substationId, action }),
    });
    const data = (await res.json().catch(() => null)) as (Bundle & { error?: string; current?: Bundle }) | null;
    if (res.ok && data !== null) {
      applyBundle(substationId, data);
      return { ok: true };
    }
    if (data?.current !== undefined) applyBundle(substationId, data.current);
    if (res.status === 401) setStaffSession(null);
    return { ok: false, error: data?.error ?? "The server could not complete this. Try again." };
  } catch {
    return { ok: false, error: "No connection. Check the internet and try again." };
  }
}

export async function signIn(substationId: string, userId: string, pin: string, nowMs: number): Promise<SignInResult> {
  if ((await resolveMode(substationId)) !== "remote") return signInLocal(substationId, userId, pin, nowMs);
  try {
    const res = await fetch("/api/staff/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ substationId, userId, pin }),
    });
    const data = (await res.json().catch(() => null)) as { error?: string; lockedUntilMs?: number } | null;
    if (res.ok) {
      setStaffSession({ substationId, userId });
      return { ok: true };
    }
    return {
      ok: false,
      error: data?.error ?? "Could not sign in",
      ...(typeof data?.lockedUntilMs === "number" ? { lockedUntilMs: data.lockedUntilMs } : {}),
    };
  } catch {
    return { ok: false, error: "No connection. Check the internet and try again." };
  }
}

export async function signOut(substationId: string): Promise<void> {
  setStaffSession(null);
  if ((await resolveMode(substationId)) !== "remote") return;
  await fetch("/api/staff/session", { method: "DELETE" }).catch(() => undefined);
}

export async function requestPermit(
  substationId: string,
  actor: StaffUser,
  input: { feederIds: FeederId[]; lane: string; reason: string; startMs: number; endMs: number },
  nowMs: number,
): Promise<ActionResult> {
  if ((await resolveMode(substationId)) !== "remote") return requestLocal(substationId, actor, input, nowMs);
  return callAction(substationId, { type: "REQUEST_PERMIT", ...input });
}

export async function withdrawPermit(substationId: string, actor: StaffUser, permitId: string, nowMs: number): Promise<ActionResult> {
  if ((await resolveMode(substationId)) !== "remote") return cancelLocal(substationId, actor, permitId, nowMs);
  return callAction(substationId, { type: "CANCEL_PERMIT", permitId });
}

export async function confirmWork(substationId: string, actor: StaffUser, permitId: string, pin: string, nowMs: number): Promise<ActionResult> {
  if ((await resolveMode(substationId)) !== "remote") return confirmLocal(substationId, actor, permitId, pin, nowMs);
  return callAction(substationId, { type: "CONFIRM_WORK", permitId, pin });
}

export async function reportFault(
  substationId: string,
  actor: StaffUser,
  input: { feederId: FeederId; category: FaultCategory; reason?: string; etaMs?: number; startMs: number },
  nowMs: number,
): Promise<ActionResult> {
  if ((await resolveMode(substationId)) !== "remote") return reportLocal(substationId, actor, input, nowMs);
  return callAction(substationId, { type: "REPORT_FAULT", ...input });
}

export async function resetPin(substationId: string, actor: StaffUser, userId: string, pin: string, nowMs: number): Promise<ActionResult> {
  if ((await resolveMode(substationId)) !== "remote") return resetPinLocal(substationId, actor, userId, pin, nowMs);
  return callAction(substationId, { type: "RESET_PIN", userId, pin });
}

/** Publishes the operator's draft. The draft is cleared only when publishing worked. */
export async function publish(substationId: string, actor: StaffUser, nowMs: number, note: string, time: (ms: number) => string): Promise<ActionResult> {
  if ((await resolveMode(substationId)) !== "remote") return publishLocal(substationId, actor, nowMs, note, time);
  const ops: DraftOp[] = getDraft(substationId).ops;
  const r = await callAction(substationId, { type: "PUBLISH", ops, note });
  if (r.ok) discardDraft(substationId);
  return r;
}

/** Demo reset of the staff side (permits, changes, balance, registry and PINs). */
export async function clearStaffData(substationId: string): Promise<ActionResult> {
  if ((await resolveMode(substationId)) !== "remote") {
    resetOps(substationId);
    return { ok: true };
  }
  return callAction(substationId, { type: "RESET_STAFF" });
}

