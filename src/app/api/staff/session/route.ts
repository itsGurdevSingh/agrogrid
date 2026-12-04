import { cookies } from "next/headers";
import { applyPinAttempt } from "@/lib/staff-auth";
import { SESSION_COOKIE, SESSION_HOURS, pinMatches, signSession } from "@/server/crypto";
import { backendMissing, currentSession, guarded, json, problem, readBody } from "@/server/http";
import { findStaff, isKnownSubstation, setGate, toStaffUser } from "@/server/repo";

/** Who is signed in on this browser. */
export async function GET(): Promise<Response> {
  const missing = backendMissing();
  if (missing !== null) return missing;
  return guarded(async () => {
    const session = await currentSession();
    if (session === null) return json({ user: null });
    const doc = await findStaff(session.userId);
    if (doc === null || doc.substationId !== session.substationId) return json({ user: null });
    return json({ user: toStaffUser(doc), substationId: session.substationId });
  });
}

/** Sign in with a name and PIN. Three wrong PINs lock sign in for 30 seconds. */
export async function POST(request: Request): Promise<Response> {
  const missing = backendMissing();
  if (missing !== null) return missing;
  return guarded(async () => {
    const body = await readBody(request);
    if (body === null) return problem(400, "Bad request");
    const { substationId, userId, pin } = body;
    if (!isKnownSubstation(substationId) || typeof userId !== "string" || typeof pin !== "string") return problem(400, "Bad request");
    const doc = await findStaff(userId);
    if (doc === null || doc.substationId !== substationId) return problem(401, "Unknown person");
    const now = Date.now();
    const check = applyPinAttempt(doc.gate, /^\d{4}$/.test(pin) && pinMatches(pin, doc.salt, doc.hash), now);
    await setGate(doc._id, check.gate);
    if (check.outcome === "wrong") return problem(401, "Wrong PIN");
    if (check.outcome !== "ok") return json({ error: "Too many wrong PINs. Try again soon.", lockedUntilMs: check.gate.lockedUntilMs }, 429);
    const exp = now + SESSION_HOURS * 3_600_000;
    const store = await cookies();
    store.set(SESSION_COOKIE, signSession({ userId: doc._id, substationId, role: doc.role, exp }), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: new Date(exp),
    });
    return json({ user: toStaffUser({ ...doc, gate: check.gate }) });
  });
}

/** Sign out. */
export async function DELETE(): Promise<Response> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  return json({ ok: true });
}
