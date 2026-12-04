import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession, type Session } from "./crypto";
import { isBackendConfigured } from "./db";

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export function problem(status: number, error: string): Response {
  return json({ error }, status);
}

/** 503 when no database is configured, so the browser falls back to browser-only mode. */
export function backendMissing(): Response | null {
  return isBackendConfigured() ? null : problem(503, "No backend configured");
}

const MAX_BODY_BYTES = 3_000_000;

/** Parses a JSON object body. Returns null when it is missing, too large or not an object. */
export async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY_BYTES) return null;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return null;
    const v: unknown = JSON.parse(text);
    return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function currentSession(): Promise<Session | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value, Date.now());
}

/** Turns an unexpected error into a 500 without leaking details. */
export async function guarded(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (err) {
    console.error("[api]", err instanceof Error ? err.message : err);
    // 502, not 503: 503 tells the browser there is no backend at all.
    if (err instanceof Error && /^Mongo/.test(err.name)) {
      return problem(502, "The database cannot be reached. Nothing was saved. Try again in a moment.");
    }
    return problem(500, "The server could not complete this. Try again.");
  }
}
