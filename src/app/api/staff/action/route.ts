import { sanitizeDraftOps } from "@/lib/draft";
import { formatTime } from "@/lib/format-time";
import { WALL_CLOCK_OFFSET_MIN } from "@/lib/schedule-engine";
import type { OpsState } from "@/lib/ops-state";
import { applyPinAttempt, isValidPin, type StaffUser } from "@/lib/staff-auth";
import { getSubstation } from "@/lib/seed";
import { linemanConfirmWork, linemanReportFault, linemanRequestPermit, withAudit, withdrawPermit, type OpsContext, type OpsResult } from "@/lib/staff-ops";
import { pinMatches } from "@/server/crypto";
import { backendMissing, currentSession, guarded, json, problem, readBody } from "@/server/http";
import { findStaff, isKnownSubstation, loadBundle, nowFor, resetStaff, saveBundle, setGate, setPin, snapshotOf, toStaffUser, type Bundle } from "@/server/repo";
import { publishPure } from "@/store/publish-core";
import { serializeSnapshot } from "@/store/substationStore";

type Outcome = { ok: true; state?: string; ops?: OpsState } | { ok: false; status: number; error: string };

const bad = (error: string, status = 400): Outcome => ({ ok: false, status, error });

function fromOps(r: OpsResult): Outcome {
  return r.ok ? { ok: true, ops: r.ops } : bad(r.error);
}

function context(substationId: string, nowMs: number): OpsContext {
  const sub = getSubstation(substationId);
  return {
    knownFeederIds: new Set(sub?.feeders.map((f) => f.id) ?? []),
    feederName: (id) => sub?.feeders.find((f) => f.id === id)?.name.en ?? id,
    nowMs,
  };
}

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : Number.NaN);
const str = (v: unknown, max = 300): string => (typeof v === "string" ? v.slice(0, max) : "");

/** Runs one action on the current copy. Pure apart from the PIN check, which reads the person's record. */
async function run(bundle: Bundle, actor: StaffUser, action: Record<string, unknown>, substationId: string): Promise<Outcome> {
  const nowMs = nowFor(bundle);
  const ctx = context(substationId, nowMs);
  switch (action.type) {
    case "REQUEST_PERMIT": {
      const feederIds = Array.isArray(action.feederIds) ? action.feederIds.filter((f): f is string => typeof f === "string").slice(0, 10) : [];
      return fromOps(
        linemanRequestPermit(bundle.ops, actor, { feederIds, lane: str(action.lane), reason: str(action.reason), startMs: num(action.startMs), endMs: num(action.endMs) }, ctx),
      );
    }
    case "CANCEL_PERMIT":
      return fromOps(withdrawPermit(bundle.ops, actor, str(action.permitId, 60), ctx));
    case "CONFIRM_WORK": {
      const doc = await findStaff(actor.id);
      if (doc === null) return bad("Sign in again", 401);
      const pin = str(action.pin, 10);
      const check = applyPinAttempt(doc.gate, /^\d{4}$/.test(pin) && pinMatches(pin, doc.salt, doc.hash), Date.now());
      await setGate(doc._id, check.gate);
      if (check.outcome === "blocked" || check.outcome === "locked-out") return bad("Too many wrong PINs. Try again in 30 seconds.", 429);
      return fromOps(linemanConfirmWork(bundle.ops, actor, str(action.permitId, 60), check.outcome === "ok", ctx));
    }
    case "REPORT_FAULT": {
      const category = action.category === "KNOWN" ? "KNOWN" : action.category === "UNKNOWN" ? "UNKNOWN" : null;
      if (category === null) return bad("Unknown fault kind");
      return fromOps(
        linemanReportFault(
          bundle.ops,
          actor,
          {
            feederId: str(action.feederId, 60),
            category,
            startMs: num(action.startMs),
            ...(typeof action.reason === "string" ? { reason: str(action.reason, 200) } : {}),
            ...(typeof action.etaMs === "number" ? { etaMs: num(action.etaMs) } : {}),
          },
          ctx,
        ),
      );
    }
    case "PUBLISH": {
      if (actor.role !== "OPERATOR") return bad("Only the operator can publish", 403);
      const draftOps = sanitizeDraftOps(action.ops);
      if (draftOps === null) return bad("The draft could not be read");
      const r = publishPure({
        snapshot: snapshotOf(bundle),
        ops: bundle.ops,
        draftOps,
        actor,
        nowMs,
        note: str(action.note),
        time: (ms) => formatTime(ms, "24h", "en", WALL_CLOCK_OFFSET_MIN),
      });
      if (!r.ok) return bad(r.error, 422);
      return { ok: true, state: serializeSnapshot({ ...snapshotOf(bundle), state: r.state }), ops: r.ops };
    }
    case "RESET_PIN": {
      if (actor.role !== "OPERATOR") return bad("Only the operator can reset a PIN", 403);
      const pin = str(action.pin, 10);
      if (!isValidPin(pin)) return bad("A PIN is exactly 4 digits");
      const target = await findStaff(str(action.userId, 60));
      if (target === null || target.substationId !== substationId) return bad("Unknown person");
      await setPin(target._id, pin);
      return { ok: true, ops: withAudit(bundle.ops, { actorId: actor.id, actorName: actor.name, actorRole: actor.role, action: "PIN_RESET", summary: `Reset the PIN of ${target.name}` }, nowMs) };
    }
    default:
      return bad("Unknown action");
  }
}

/**
 * Staff actions that must run on the server: lineman actions (permits, PIN confirmation, fault reports),
 * publishing the operator's draft, and PIN resets. Retries on a concurrent write.
 */
export async function POST(request: Request): Promise<Response> {
  const missing = backendMissing();
  if (missing !== null) return missing;
  return guarded(async () => {
    const session = await currentSession();
    if (session === null) return problem(401, "Sign in again");
    const body = await readBody(request);
    if (body === null) return problem(400, "Bad request");
    const substationId = body.substationId;
    if (!isKnownSubstation(substationId) || substationId !== session.substationId) return problem(403, "You are signed in to another substation");
    const action = body.action;
    if (typeof action !== "object" || action === null) return problem(400, "Bad request");
    const doc = await findStaff(session.userId);
    if (doc === null || doc.substationId !== substationId) return problem(401, "Sign in again");
    const actor = toStaffUser(doc);

    if ((action as { type?: unknown }).type === "RESET_STAFF") {
      if (actor.role !== "OPERATOR") return problem(403, "Only the operator can do this");
      await resetStaff(substationId);
      return json(await loadBundle(substationId));
    }

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const bundle = await loadBundle(substationId);
      const out = await run(bundle, actor, action as Record<string, unknown>, substationId);
      if (!out.ok) return json({ error: out.error, current: bundle }, out.status);
      const saved = await saveBundle(substationId, bundle.version, {
        ...(out.state === undefined ? {} : { state: out.state }),
        ...(out.ops === undefined ? {} : { ops: out.ops }),
      });
      if (saved) return json(await loadBundle(substationId));
    }
    return problem(409, "The substation is busy. Try again.");
  });
}
