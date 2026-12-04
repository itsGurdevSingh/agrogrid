/**
 * Staff actions as the screens call them. With a server they run there (so PINs are checked against
 * hashes and every write is authorised); without one they run on the browser copy.
 * The browser copy is used only when the server says no database is configured (503). Any other
 * failure is shown as an error, so a change is never kept only in this browser by mistake.
 */
import type { StaffUser } from "@/lib/staff-auth";
import type { FaultCategory, FeederId } from "@/lib/types";
import { discardDraft, getDraft } from "./draftStore";
import { getOps, resetOps, setStaffSession } from "./opsStore";
import { publishDraft as publishLocal } from "./publish";
import { notify } from "./feedbackStore";
import { applyBundle, getSyncMode, noteActionResult, noteServerAnswer } from "./remoteSync";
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

const OFFLINE = "No connection to the server. Nothing was saved. Check the internet and try again.";

/** Sends a request unless the app already knows it runs without a server. Returns null for "use the browser copy". */
async function send(path: string, init: RequestInit): Promise<Response | null> {
  if (getSyncMode() === "local") return null;
  const res = await fetch(path, { ...init, headers: { "Content-Type": "application/json", ...(init.headers ?? {}) } });
  noteServerAnswer(res.status);
  return res.status === 503 ? null : res;
}

/** What to tell the person when an action worked. */
const DONE: Record<string, string> = {
  REQUEST_PERMIT: "Permit request sent to the operator",
  CANCEL_PERMIT: "Permit request withdrawn",
  CONFIRM_WORK: "Work confirmed as finished",
  REPORT_FAULT: "Fault report sent to the operator",
  RESET_PIN: "PIN changed",
  PUBLISH: "Published. Farmers see it now.",
  RESET_STAFF: "Staff data cleared",
};

/** Runs an action and shows a message about the result, so every press visibly does something. */
async function callAction(substationId: string, action: Record<string, unknown>, local: () => ActionResult): Promise<ActionResult> {
  const r = await callActionQuiet(substationId, action, local);
  const type = typeof action.type === "string" ? action.type : "";
  if (r.ok) notify("done", DONE[type] ?? "Saved");
  else notify("error", "Not saved", { detail: r.error });
  return r;
}

async function callActionQuiet(substationId: string, action: Record<string, unknown>, local: () => ActionResult): Promise<ActionResult> {
  let res: Response | null;
  try {
    res = await send("/api/staff/action", { method: "POST", body: JSON.stringify({ substationId, action }) });
  } catch {
    noteActionResult(false, OFFLINE);
    return { ok: false, error: OFFLINE };
  }
  if (res === null) return local();
  const data = (await res.json().catch(() => null)) as (Bundle & { error?: string; current?: Bundle }) | null;
  if (res.ok && data !== null) {
    applyBundle(substationId, data);
    noteActionResult(true);
    return { ok: true };
  }
  if (data?.current !== undefined) applyBundle(substationId, data.current);
  if (res.status === 401) setStaffSession(null);
  const error = data?.error ?? (res.status >= 500 ? "The database cannot be reached. Nothing was saved. Try again in a moment." : "The server refused this.");
  noteActionResult(false, error);
  return { ok: false, error };
}

export async function signIn(substationId: string, userId: string, pin: string, nowMs: number): Promise<SignInResult> {
  let res: Response | null;
  try {
    res = await send("/api/staff/session", { method: "POST", body: JSON.stringify({ substationId, userId, pin }) });
  } catch {
    return { ok: false, error: OFFLINE };
  }
  if (res === null) return signInLocal(substationId, userId, pin, nowMs);
  const data = (await res.json().catch(() => null)) as { error?: string; lockedUntilMs?: number } | null;
  if (res.ok) {
    setStaffSession({ substationId, userId });
    return { ok: true };
  }
  return {
    ok: false,
    error: data?.error ?? (res.status >= 500 ? "The database cannot be reached. Try again in a moment." : "Could not sign in"),
    ...(typeof data?.lockedUntilMs === "number" ? { lockedUntilMs: data.lockedUntilMs } : {}),
  };
}

/**
 * Demo sign in without a PIN: as the substation's operator or its first lineman. Returns who was
 * signed in. Without a server it signs in on this browser with the demo person.
 */
export async function demoSignIn(substationId: string, role: "OPERATOR" | "LINEMAN"): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  let res: Response | null;
  try {
    res = await send("/api/staff/session", { method: "POST", body: JSON.stringify({ substationId, demo: role }) });
  } catch {
    return { ok: false, error: OFFLINE };
  }
  if (res === null) {
    const person = getOps(substationId).users.find((u) => u.role === role);
    if (person === undefined) return { ok: false, error: "No demo person for this role" };
    setStaffSession({ substationId, userId: person.id });
    return { ok: true, userId: person.id };
  }
  const data = (await res.json().catch(() => null)) as { error?: string; user?: { id: string } } | null;
  if (res.ok && data?.user !== undefined) {
    setStaffSession({ substationId, userId: data.user.id });
    return { ok: true, userId: data.user.id };
  }
  return { ok: false, error: data?.error ?? (res.status >= 500 ? "The database cannot be reached. Try again in a moment." : "Could not sign in") };
}

export async function signOut(): Promise<void> {
  setStaffSession(null);
  try {
    await send("/api/staff/session", { method: "DELETE" });
  } catch {
    // The cookie expires on its own.
  }
}

export function requestPermit(
  substationId: string,
  actor: StaffUser,
  input: { feederIds: FeederId[]; lane: string; reason: string; startMs: number; endMs: number },
  nowMs: number,
): Promise<ActionResult> {
  return callAction(substationId, { type: "REQUEST_PERMIT", ...input }, () => requestLocal(substationId, actor, input, nowMs));
}

export function withdrawPermit(substationId: string, actor: StaffUser, permitId: string, nowMs: number): Promise<ActionResult> {
  return callAction(substationId, { type: "CANCEL_PERMIT", permitId }, () => cancelLocal(substationId, actor, permitId, nowMs));
}

export function confirmWork(substationId: string, actor: StaffUser, permitId: string, pin: string, nowMs: number): Promise<ActionResult> {
  return callAction(substationId, { type: "CONFIRM_WORK", permitId, pin }, () => confirmLocal(substationId, actor, permitId, pin, nowMs));
}

export function reportFault(
  substationId: string,
  actor: StaffUser,
  input: { feederId: FeederId; category: FaultCategory; reason?: string; etaMs?: number; startMs: number },
  nowMs: number,
): Promise<ActionResult> {
  return callAction(substationId, { type: "REPORT_FAULT", ...input }, () => reportLocal(substationId, actor, input, nowMs));
}

export function resetPin(substationId: string, actor: StaffUser, userId: string, pin: string, nowMs: number): Promise<ActionResult> {
  return callAction(substationId, { type: "RESET_PIN", userId, pin }, () => resetPinLocal(substationId, actor, userId, pin, nowMs));
}

/** Publishes the operator's draft. The draft is cleared only when publishing worked. */
export async function publish(substationId: string, actor: StaffUser, nowMs: number, note: string, time: (ms: number) => string): Promise<ActionResult> {
  const ops = getDraft(substationId).ops;
  const r = await callAction(substationId, { type: "PUBLISH", ops, note }, () => publishLocal(substationId, actor, nowMs, note, time));
  if (r.ok && getSyncMode() !== "local") discardDraft(substationId);
  return r;
}

/** Demo reset of the staff side (permits, changes, balance, registry and PINs). */
export function clearStaffData(substationId: string): Promise<ActionResult> {
  return callAction(substationId, { type: "RESET_STAFF" }, () => {
    resetOps(substationId);
    return { ok: true };
  });
}
