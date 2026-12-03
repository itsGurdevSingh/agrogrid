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
import { totalMinutes } from "@/lib/intervals";
import {
  approvePermit,
  cancelPermit,
  closePermit,
  confirmWorkDone,
  rejectPermit,
  requestPermit,
  type Evidence,
  type Permit,
  type PermitRequestInput,
  type PermitResult,
} from "@/lib/permits";
import { appendAudit, type AuditInput } from "@/lib/registry";
import { checkPin, isValidPin, type StaffUser } from "@/lib/staff-auth";
import {
  effectiveSupplySpans,
  editDeltaMinutes,
  validateSupplyEdit,
  type SupplyEdit,
  type SupplyEditKind,
} from "@/lib/supply-plan";
import type { FaultCategory, FeederId } from "@/lib/types";
import {
  getOps,
  setStaffSession,
  takeId,
  updateOps,
  type OpsState,
} from "./opsStore";
import {
  getSnapshot,
  logFault,
  resolveFault,
  updateFaultEstimate,
  upgradeFaultToKnown,
  type MutationResult,
} from "./substationStore";

export type ActionResult = { ok: true } | { ok: false; error: string };

const ok: ActionResult = { ok: true };
const fail = (error: string): ActionResult => ({ ok: false, error });

function mutationError(r: MutationResult): ActionResult {
  if (r.ok) return ok;
  return fail("message" in r && typeof r.message === "string" ? r.message : "The change was not accepted");
}

function actorAudit(actor: StaffUser, action: string, summary: string, extra: Partial<AuditInput> = {}): AuditInput {
  return { actorId: actor.id, actorName: actor.name, actorRole: actor.role, action, summary, ...extra };
}

/** Writes one registry entry (and nothing else). */
function record(substationId: string, entry: AuditInput, nowMs: number): void {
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

export function opAddSupplyEdit(
  substationId: string,
  actor: StaffUser,
  input: { feederId: FeederId; kind: SupplyEditKind; startMs: number; endMs: number; note?: string },
  nowMs: number,
): ActionResult {
  const denied = requireRole(substationId, actor, "OPERATOR");
  if (denied !== undefined) return fail(denied);
  const sub = getSnapshot(substationId).state;
  const known = new Set(Object.keys(sub.feeders));
  const edit = { ...input, byName: actor.name };
  const checked = validateSupplyEdit(edit, known);
  if (!checked.ok) return fail(checked.error);
  const ops = getOps(substationId);
  const before = effectiveSupplySpans(input.feederId, sub.rotation, ops.edits, input.startMs, input.endMs);
  const delta = editDeltaMinutes(before, edit);
  if (delta === 0) {
    return fail(input.kind === "ADD" ? `${feederName(substationId, input.feederId)} already has power for that whole window` : `${feederName(substationId, input.feederId)} has no power in that window to remove`);
  }
  const label = input.kind === "ADD" ? "Extra supply" : "Supply removed";
  updateOps(substationId, (s) => {
    const t = takeId(s, "E-");
    const saved: SupplyEdit = { id: t.id, ...edit };
    const entry = makeLedgerEntry(
      {
        feederId: input.feederId,
        minutes: input.kind === "ADD" ? -delta : delta,
        reason: `${label}${input.note ? `: ${input.note}` : ""}`,
        source: "EDIT",
        byName: actor.name,
      },
      nowMs,
      s.settings.balanceWindowHours,
      `L-${t.state.seq}`,
    );
    const withEdit: OpsState = {
      ...t.state,
      seq: t.state.seq + 1,
      edits: [...t.state.edits, saved],
      ledger: entry === undefined ? t.state.ledger : [...t.state.ledger, { ...entry, refId: t.id }],
    };
    const a = takeId(withEdit, "A-");
    return {
      ...a.state,
      audit: appendAudit(
        a.state.audit,
        actorAudit(actor, input.kind === "ADD" ? "SUPPLY_ADDED" : "SUPPLY_REMOVED", `${label} for ${feederName(substationId, input.feederId)}, ${delta} min`, {
          feederIds: [input.feederId],
          ...(input.note ? { reason: input.note } : {}),
        }),
        nowMs,
        a.id,
      ),
    };
  });
  return ok;
}

/** Compensation chosen by the operator: one feeder gives a window back, another receives it. */
export function opTransferSupply(
  substationId: string,
  actor: StaffUser,
  input: { fromFeederId: FeederId; toFeederId: FeederId; startMs: number; endMs: number },
  nowMs: number,
): ActionResult {
  if (input.fromFeederId === input.toFeederId) return fail("Choose two different feeders");
  const first = opAddSupplyEdit(
    substationId,
    actor,
    { feederId: input.fromFeederId, kind: "REMOVE", startMs: input.startMs, endMs: input.endMs, note: `Compensation to ${feederName(substationId, input.toFeederId)}` },
    nowMs,
  );
  if (!first.ok) return first;
  return opAddSupplyEdit(
    substationId,
    actor,
    { feederId: input.toFeederId, kind: "ADD", startMs: input.startMs, endMs: input.endMs, note: `Compensation from ${feederName(substationId, input.fromFeederId)}` },
    nowMs,
  );
}

/** Undo an edit that has not started yet. Its balance entries are waived. */
export function opCancelSupplyEdit(substationId: string, actor: StaffUser, editId: string, nowMs: number): ActionResult {
  const denied = requireRole(substationId, actor, "OPERATOR");
  if (denied !== undefined) return fail(denied);
  const edit = getOps(substationId).edits.find((e) => e.id === editId);
  if (edit === undefined) return fail("Edit not found");
  if (edit.startMs <= nowMs) return fail("This window has already started");
  updateOps(substationId, (s) => ({
    ...s,
    edits: s.edits.filter((e) => e.id !== editId),
    ledger: s.ledger.map((l) => (l.refId === editId && l.waivedAtMs === undefined ? { ...l, waivedAtMs: nowMs } : l)),
  }));
  record(
    substationId,
    actorAudit(actor, "SUPPLY_EDIT_CANCELLED", `Cancelled a ${edit.kind === "ADD" ? "extra supply" : "removed"} window for ${feederName(substationId, edit.feederId)}`, { feederIds: [edit.feederId] }),
    nowMs,
  );
  return ok;
}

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

export function staffLogFault(
  substationId: string,
  actor: StaffUser,
  input: { feederId: FeederId; category: FaultCategory; reason?: string; etaMs?: number; lostMinutes: number; outageStartMs: number },
  nowMs: number,
): ActionResult {
  const user = currentUser(substationId, actor.id);
  if (user === undefined) return fail("Sign in again");
  if (user.role === "LINEMAN" && !user.feederIds.includes(input.feederId)) {
    return fail("A lineman can only report faults on their own feeders");
  }
  const r = mutationError(logFault(substationId, input, { nowMs }));
  if (!r.ok) return r;
  record(
    substationId,
    actorAudit(user, "FAULT_LOGGED", `${input.category === "KNOWN" ? "Known" : "Unknown"} fault on ${feederName(substationId, input.feederId)}`, {
      feederIds: [input.feederId],
      ...(input.reason ? { reason: input.reason } : {}),
    }),
    nowMs,
  );
  return ok;
}

export function opReviseEstimate(substationId: string, actor: StaffUser, feederId: FeederId, etaMs: number, nowMs: number): ActionResult {
  const denied = requireRole(substationId, actor, "OPERATOR");
  if (denied !== undefined) return fail(denied);
  const r = mutationError(updateFaultEstimate(substationId, feederId, etaMs, { nowMs }));
  if (r.ok) record(substationId, actorAudit(actor, "FAULT_ESTIMATE_SET", `New repair estimate for ${feederName(substationId, feederId)}`, { feederIds: [feederId] }), nowMs);
  return r;
}

export function opUpgradeFault(substationId: string, actor: StaffUser, feederId: FeederId, reason: string, etaMs: number | undefined, nowMs: number): ActionResult {
  const denied = requireRole(substationId, actor, "OPERATOR");
  if (denied !== undefined) return fail(denied);
  const r = mutationError(upgradeFaultToKnown(substationId, feederId, reason, etaMs, { nowMs }));
  if (r.ok) record(substationId, actorAudit(actor, "FAULT_UPGRADED", `Fault on ${feederName(substationId, feederId)} is now known`, { feederIds: [feederId], reason }), nowMs);
  return r;
}

/** Resolves the fault. The supply really lost during it is credited to the feeder's balance. */
export function opResolveFault(substationId: string, actor: StaffUser, feederId: FeederId, nowMs: number): ActionResult {
  const denied = requireRole(substationId, actor, "OPERATOR");
  if (denied !== undefined) return fail(denied);
  const state = getSnapshot(substationId).state;
  const fault = state.faults.find((f) => f.feederId === feederId && !f.resolved);
  if (fault === undefined) return fail("No open fault on this feeder");
  const lost = totalMinutes(effectiveSupplySpans(feederId, state.rotation, getOps(substationId).edits, fault.outageStartMs, Math.max(nowMs, fault.outageStartMs + 60_000)));
  const r = mutationError(resolveFault(substationId, feederId, { nowMs }));
  if (!r.ok) return r;
  updateOps(substationId, (s) => {
    const t = takeId(s, "L-");
    const entry = makeLedgerEntry(
      { feederId, minutes: lost, reason: "Supply lost during a fault", source: "FAULT", byName: actor.name },
      nowMs,
      s.settings.balanceWindowHours,
      t.id,
    );
    return entry === undefined ? s : { ...t.state, ledger: [...t.state.ledger, entry] };
  });
  record(substationId, actorAudit(actor, "FAULT_RESOLVED", `Fault on ${feederName(substationId, feederId)} resolved, ${lost} min of supply lost`, { feederIds: [feederId] }), nowMs);
  return ok;
}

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

export function opApprovePermit(substationId: string, actor: StaffUser, permitId: string, nowMs: number): ActionResult {
  const denied = requireRole(substationId, actor, "OPERATOR");
  if (denied !== undefined) return fail(denied);
  return apply(substationId, actor, permitId, nowMs, (p) => approvePermit(p, { id: actor.id, name: actor.name }, nowMs), (p) =>
    actorAudit(actor, "PERMIT_APPROVED", `Approved permit ${p.id} for ${p.lane}`, { feederIds: p.feederIds }),
  );
}

export function opRejectPermit(substationId: string, actor: StaffUser, permitId: string, reason: string, nowMs: number): ActionResult {
  const denied = requireRole(substationId, actor, "OPERATOR");
  if (denied !== undefined) return fail(denied);
  return apply(substationId, actor, permitId, nowMs, (p) => rejectPermit(p, { id: actor.id, name: actor.name }, reason, nowMs), (p) =>
    actorAudit(actor, "PERMIT_REJECTED", `Rejected permit ${p.id} for ${p.lane}`, { feederIds: p.feederIds, reason: reason.trim() }),
  );
}

export function opClosePermit(substationId: string, actor: StaffUser, permitId: string, nowMs: number, evidence?: Evidence): ActionResult {
  const denied = requireRole(substationId, actor, "OPERATOR");
  if (denied !== undefined) return fail(denied);
  return apply(substationId, actor, permitId, nowMs, (p) => closePermit(p, { id: actor.id, name: actor.name }, nowMs, evidence), (p) =>
    actorAudit(
      actor,
      p.closeMode === "OVERRIDE" ? "PERMIT_CLOSED_WITHOUT_CONFIRMATION" : "PERMIT_CLOSED",
      p.closeMode === "OVERRIDE"
        ? `Closed permit ${p.id} without the lineman's confirmation and took responsibility`
        : `Closed permit ${p.id} after the lineman confirmed`,
      {
        feederIds: p.feederIds,
        ...(evidence?.kind === "LETTER" ? { reason: evidence.letter.trim() } : {}),
        ...(evidence?.kind === "IMAGE" ? { attachment: evidence.imageDataUrl } : {}),
      },
    ),
  );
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
