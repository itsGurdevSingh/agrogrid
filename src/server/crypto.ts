import "server-only";
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { StaffRole } from "@/lib/registry";

/** Hashes a PIN with a random salt. */
export function hashPin(pin: string): { salt: string; hash: string } {
  const salt = randomBytes(16).toString("hex");
  return { salt, hash: scryptSync(pin, salt, 32).toString("hex") };
}

export function pinMatches(pin: string, salt: string, hash: string): boolean {
  const got = scryptSync(pin, salt, 32);
  const want = Buffer.from(hash, "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}

function secret(): Buffer {
  const own = process.env.SESSION_SECRET;
  if (own !== undefined && own.length >= 16) return Buffer.from(own);
  // Falls back to a key derived from the database URI, which is also a server-only secret.
  return createHash("sha256").update(`agrogrid-session:${process.env.MONGODB_URI ?? ""}`).digest();
}

export interface Session {
  userId: string;
  substationId: string;
  role: StaffRole;
  /** Expiry, epoch ms. */
  exp: number;
}

export const SESSION_COOKIE = "ag_staff";
export const SESSION_HOURS = 12;

export function signSession(s: Session): string {
  const body = Buffer.from(JSON.stringify(s)).toString("base64url");
  const mac = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

/** The session in a cookie value, or null when it is missing, forged or expired. */
export function verifySession(value: string | undefined, nowMs: number): Session | null {
  if (value === undefined) return null;
  const [body, mac] = value.split(".");
  if (body === undefined || mac === undefined) return null;
  const want = createHmac("sha256", secret()).update(body).digest();
  const got = Buffer.from(mac, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<Session>;
    if (typeof s.userId !== "string" || typeof s.substationId !== "string" || typeof s.exp !== "number") return null;
    if (s.role !== "OPERATOR" && s.role !== "LINEMAN") return null;
    if (s.exp <= nowMs) return null;
    return { userId: s.userId, substationId: s.substationId, role: s.role, exp: s.exp };
  } catch {
    return null;
  }
}
