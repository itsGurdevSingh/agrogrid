/**
 * Everything staff can do. Each action checks the actor's role, changes the store
 * and writes the registry entry with the actor's name. The time is always passed in.
 * English only: staff screens are not translated.
 */
import {
  balanceOf,
  clampBalanceWindowHours,
  makeLedgerEntry,
  type LedgerEntry,
} from "@/lib/balance";
import {
  cancelPermit,
  confirmWorkDone,
  requestPermit,
  type Permit,
  type PermitRequestInput,
  type PermitResult,
} from "@/lib/permits";
import { appendAudit, type AuditInput } from "@/lib/registry";
import { checkPin, isValidPin, type StaffUser } from "@/lib/staff-auth";
import { clampCapacity } from "@/lib/capacity";
import type { FaultCategory, FeederId } from "@/lib/types";
import {
  getOps,
  type FaultReport,
  setStaffSession,
  takeId,
  updateOps,
} from "./opsStore";
import { getSnapshot } from "./substationStore";

export type ActionResult = { ok: true } | { ok: false; error: string };

const ok: ActionResult = { ok: true };
const fail = (error: string): ActionResult => ({ ok: false, error });

export function actorAudit(actor: StaffUser, action: string, summary: string, extra: Partial<AuditInput> = {}): AuditInput {
  return { actorId: actor.id, actorName: actor.name, actorRole: actor.role, action, summary, ...extra };
}

/** Writes one registry entry (and nothing else). */
export function record(substationId: string, entry: AuditInput, nowMs: number): void {
  updateOps(substationId, (s) => {
    const t = takeId(s, "A-");
    return { ...t.state, audit: appendAudit(t.state.audit, entry, nowMs, t.id) };
  });
}

function currentUser(substationId: string, actorId: string): StaffUser | undefined {
  return getOps(substationId).users.find((u) => u.id === actorId);
}

function requireRole(substationId: string, actor: StaffUser, role: StaffUser["role"]): string | undefined {
  const user = currentUser(substationId, actor.id);
  if (user === undefined || user.role !== role) {
    return role === "OPERATOR" ? "Only the operator can do this" : "Only a lineman can do this";
  }
  return undefined;
}

function feederName(substationId: string, feederId: FeederId): string {
  return getSnapshot(substationId).state.feeders[feederId]?.name.en ?? feederId;
}

function feederNames(substationId: string, ids: readonly FeederId[]): string {
  return ids.map((id) => feederName(substationId, id)).join(", ");
}

// --- Sign in ------------------------------------------------------------------

export type SignInResult =
  | { ok: true }
  | { ok: false; error: string; lockedUntilMs?: number };

export function signIn(substationId: string, userId: string, pin: string, nowMs: number): SignInResult {
  const user = currentUser(substationId, userId);
  if (user === undefined) return { ok: false, error: "Unknown person" };
  const check = checkPin(user, pin, nowMs);
  updateOps(substationId, (s) => ({ ...s, users: s.users.map((u) => (u.id === userId ? { ...u, gate: check.gate } : u)) }));
  if (check.outcome === "ok") {
    setStaffSession({ substationId, userId });
    return { ok: true };
  }
  if (check.outcome === "wrong") return { ok: false, error: "Wrong PIN" };
  return {
    ok: false,
    error: "Too many wrong PINs. Try again soon.",
    ...(check.gate.lockedUntilMs === null ? {} : { lockedUntilMs: check.gate.lockedUntilMs }),
  };
}

export function signOut(): void {
  setStaffSession(null);
}

// --- Operator: schedule and balance ---------------------------------------------

export function opAdjustBalance(
  substationId: string,
  actor: StaffUser,
  input: { feederId: FeederId; minutes: number; reason: string },
  nowMs: number,
): ActionResult {
  const denied = requireRole(substationId, actor, "OPERATOR");
  if (denied !== undefined) return fail(denied);
  if (input.reason.trim() === "") return fail("Write a reason");
  let result: ActionResult = ok;
  updateOps(substationId, (s) => {
    const t = takeId(s, "L-");
    const entry: LedgerEntry | undefined = makeLedgerEntry(
      { feederId: input.feederId, minutes: input.minutes, reason: input.reason.trim(), source: "MANUAL", byName: actor.name },
      nowMs,
      s.settings.balanceWindowHours,
      t.id,
    );
    if (entry === undefined) {
      result = fail("Enter a number of minutes, not zero");
      return s;
    }
    return { ...t.state, ledger: [...t.state.ledger, entry] };
  });
  if (result.ok) {
    record(
      substationId,
      actorAudit(actor, "BALANCE_ADJUSTED", `Balance of ${feederName(substationId, input.feederId)} changed by ${Math.round(input.minutes)} min`, { feederIds: [input.feederId], reason: input.reason.trim() }),
      nowMs,
    );
  }
  return result;
}

export function opWaiveEntry(substationId: string, actor: StaffUser, entryId: string, nowMs: number): ActionResult {
  const denied = requireRole(substationId, actor, "OPERATOR");
  if (denied !== undefined) return fail(denied);
  const entry = getOps(substationId).ledger.find((l) => l.id === entryId);
  if (entry === undefined) return fail("Entry not found");
  updateOps(substationId, (s) => ({ ...s, ledger: s.ledger.map((l) => (l.id === entryId ? { ...l, waivedAtMs: nowMs } : l)) }));
  record(substationId, actorAudit(actor, "BALANCE_WAIVED", `Waived ${entry.minutes} min for ${feederName(substationId, entry.feederId)}`, { feederIds: [entry.feederId], reason: entry.reason }), nowMs);
  return ok;
}

export function opSetBalanceWindow(substationId: string, actor: StaffUser, hours: number, nowMs: number): ActionResult {
  const denied = requireRole(substationId, actor, "OPERATOR");
  if (denied !== undefined) return fail(denied);
  if (!Number.isFinite(hours)) return fail("Enter the hours");
  const value = clampBalanceWindowHours(hours);
  updateOps(substationId, (s) => ({ ...s, settings: { ...s.settings, balanceWindowHours: value } }));
  record(substationId, actorAudit(actor, "BALANCE_WINDOW_SET", `Balance window set to ${value} hours`), nowMs);
  return ok;
}

// --- Faults (operator and lineman) --------------------------------------------

// --- Permits ------------------------------------------------------------------

function savePermit(substationId: string, permit: Permit): void {
  updateOps(substationId, (s) => ({
    ...s,
    permits: s.permits.some((p) => p.id === permit.id) ? s.permits.map((p) => (p.id === permit.id ? permit : p)) : [...s.permits, permit],
  }));
}

function permitById(substationId: string, id: string): Permit | undefined {
  return getOps(substationId).permits.find((p) => p.id === id);
}

function apply(
  substationId: string,
  actor: StaffUser,
  permitId: string,
  nowMs: number,
  run: (p: Permit) => PermitResult,
  audit: (p: Permit) => AuditInput,
): ActionResult {
  const permit = permitById(substationId, permitId);
  if (permit === undefined) return fail("Permit not found");
  const r = run(permit);
  if (!r.ok) return fail(r.error);
  savePermit(substationId, r.permit);
  record(substationId, audit(r.permit), nowMs);
  return ok;
}

export function lmRequestPermit(substationId: string, actor: StaffUser, input: PermitRequestInput, nowMs: number): ActionResult {
  const denied = requireRole(substationId, actor, "LINEMAN");
  if (denied !== undefined) return fail(denied);
  const known = new Set(Object.keys(getSnapshot(substationId).state.feeders));
  const t = takeId(getOps(substationId), "P-");
  const r = requestPermit(input, { id: actor.id, name: actor.name }, known, nowMs, t.id);
  if (!r.ok) return fail(r.error);
  updateOps(substationId, (s) => ({ ...takeId(s, "P-").state, permits: [...s.permits, r.permit] }));
  record(substationId, actorAudit(actor, "PERMIT_REQUESTED", `Permit requested for ${input.lane.trim()} (${feederNames(substationId, r.permit.feederIds)})`, { feederIds: r.permit.feederIds, reason: r.permit.reason }), nowMs);
  return ok;
}

/** Lineman or operator withdraws a permit that has not started. */
export function cancelPermitAction(substationId: string, actor: StaffUser, permitId: string, nowMs: number): ActionResult {
  const user = currentUser(substationId, actor.id);
  if (user === undefined) return fail("Sign in again");
  const permit = permitById(substationId, permitId);
  if (permit !== undefined && user.role === "LINEMAN" && permit.requestedBy.id !== user.id) return fail("This is not your permit");
  return apply(substationId, user, permitId, nowMs, (p) => cancelPermit(p, { id: user.id, name: user.name }, nowMs), (p) =>
    actorAudit(user, "PERMIT_CANCELLED", `Cancelled permit ${p.id} for ${p.lane}`, { feederIds: p.feederIds }),
  );
}

/** The lineman confirms finished work with their own PIN. */
export function lmConfirmWork(substationId: string, actor: StaffUser, permitId: string, pin: string, nowMs: number): ActionResult {
  const denied = requireRole(substationId, actor, "LINEMAN");
  if (denied !== undefined) return fail(denied);
  const user = currentUser(substationId, actor.id);
  if (user === undefined) return fail("Sign in again");
  const check = checkPin(user, pin, nowMs);
  updateOps(substationId, (s) => ({ ...s, users: s.users.map((u) => (u.id === user.id ? { ...u, gate: check.gate } : u)) }));
  if (check.outcome === "blocked" || check.outcome === "locked-out") return fail("Too many wrong PINs. Try again in 30 seconds.");
  return apply(substationId, user, permitId, nowMs, (p) => confirmWorkDone(p, { id: user.id, name: user.name }, check.outcome === "ok", nowMs), (p) =>
    actorAudit(user, "PERMIT_WORK_CONFIRMED", `Confirmed that work for permit ${p.id} is finished`, { feederIds: p.feederIds }),
  );
}

// --- People ---------------------------------------------------------------------

export function opResetPin(substationId: string, actor: StaffUser, userId: string, newPin: string, nowMs: number): ActionResult {
  const denied = requireRole(substationId, actor, "OPERATOR");
  if (denied !== undefined) return fail(denied);
  if (!isValidPin(newPin)) return fail("A PIN is exactly 4 digits");
  const target = currentUser(substationId, userId);
  if (target === undefined) return fail("Unknown person");
  updateOps(substationId, (s) => ({
    ...s,
    users: s.users.map((u) => (u.id === userId ? { ...u, pin: newPin, gate: { failedAttempts: 0, lockedUntilMs: null } } : u)),
  }));
  record(substationId, actorAudit(actor, "PIN_RESET", `Reset the PIN of ${target.name}`), nowMs);
  return ok;
}

/** The current balance of a feeder, for screens. */
export function balanceFor(substationId: string, feederId: FeederId, nowMs: number): number {
  return balanceOf(getOps(substationId).ledger, feederId, nowMs);
}

export function opSetCapacity(substationId: string, actor: StaffUser, capacity: number, nowMs: number): ActionResult {
  const denied = requireRole(substationId, actor, "OPERATOR");
  if (denied !== undefined) return fail(denied);
  const value = clampCapacity(capacity);
  updateOps(substationId, (s) => ({ ...s, settings: { ...s.settings, capacity: value } }));
  record(substationId, actorAudit(actor, "CAPACITY_SET", `Substation capacity set to ${value} feeder${value === 1 ? "" : "s"} at a time`), nowMs);
  return ok;
}

/** A lineman reports a fault. It reaches the operator as a report; the operator adds it to the draft. */
export function lmReportFault(
  substationId: string,
  actor: StaffUser,
  input: { feederId: FeederId; category: FaultCategory; reason?: string; etaMs?: number; startMs: number },
  nowMs: number,
): ActionResult {
  const denied = requireRole(substationId, actor, "LINEMAN");
  if (denied !== undefined) return fail(denied);
  const user = currentUser(substationId, actor.id);
  if (user === undefined || !user.feederIds.includes(input.feederId)) return fail("A lineman can only report faults on their own feeders");
  if (input.category === "KNOWN" && (input.reason ?? "").trim() === "") return fail("Write the cause of a known fault");
  if (input.category === "KNOWN" && !(input.etaMs !== undefined && input.etaMs > input.startMs)) return fail("The repair estimate must be after the start");
  updateOps(substationId, (s) => {
    const t = takeId(s, "R-");
    const report: FaultReport = { id: t.id, ...input, byId: user.id, byName: user.name, atMs: nowMs };
    return { ...t.state, faultReports: [...t.state.faultReports, report] };
  });
  record(substationId, actorAudit(user, "FAULT_REPORTED", `Reported a ${input.category === "KNOWN" ? "known" : "unknown"} fault on ${feederName(substationId, input.feederId)}`, { feederIds: [input.feederId], ...(input.reason ? { reason: input.reason } : {}) }), nowMs);
  return ok;
}

/** The operator has dealt with a report (added it to the draft or dismissed it). */
export function opHandleReport(substationId: string, reportId: string, nowMs: number): void {
  updateOps(substationId, (s) => ({ ...s, faultReports: s.faultReports.map((r) => (r.id === reportId ? { ...r, handledAtMs: nowMs } : r)) }));
}
