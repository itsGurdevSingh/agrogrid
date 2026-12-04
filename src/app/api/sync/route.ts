import type { NextRequest } from "next/server";
import { parseOps } from "@/lib/ops-state";
import { checkOperatorWrite } from "@/lib/staff-ops";
import { backendMissing, currentSession, guarded, json, problem, readBody } from "@/server/http";
import { isKnownSubstation, loadBundle, saveBundle } from "@/server/repo";
import { parseStateJson } from "@/store/substationStore";

/** Everything a screen needs for one substation. Public: farmers read it without signing in. */
export async function GET(request: NextRequest): Promise<Response> {
  const missing = backendMissing();
  if (missing !== null) return missing;
  return guarded(async () => {
    const id = request.nextUrl.searchParams.get("substation");
    if (!isKnownSubstation(id)) return problem(400, "Unknown substation");
    return json(await loadBundle(id));
  });
}

/**
 * The signed-in operator writes the substation state and staff data. The write is refused if
 * someone else wrote first (409, with the current copy), and the registry stays append-only.
 */
export async function PUT(request: NextRequest): Promise<Response> {
  const missing = backendMissing();
  if (missing !== null) return missing;
  return guarded(async () => {
    const session = await currentSession();
    if (session === null) return problem(401, "Sign in again");
    const body = await readBody(request);
    if (body === null) return problem(400, "Bad request");
    const id = body.substationId;
    if (!isKnownSubstation(id)) return problem(400, "Unknown substation");
    if (session.role !== "OPERATOR" || session.substationId !== id) return problem(403, "Only the operator of this substation can change it");
    const base = body.baseVersion;
    if (typeof base !== "number" || !Number.isInteger(base)) return problem(400, "Bad version");

    const current = await loadBundle(id);
    if (current.version !== base) return json({ error: "Someone else changed this first", current }, 409);

    let state: string | undefined;
    if (typeof body.state === "string") {
      if (parseStateJson(body.state) === null) return problem(400, "The substation state is not valid");
      state = body.state;
    }
    let ops = undefined;
    if (body.ops !== undefined) {
      const parsed = parseOps(JSON.stringify(body.ops), id);
      const issue = checkOperatorWrite(current.ops, parsed, session.userId);
      if (issue !== undefined) return problem(400, issue);
      // People are never written here; PINs change only through the PIN endpoint.
      ops = { ...parsed, users: current.ops.users };
    }
    const saved = await saveBundle(id, base, { ...(state === undefined ? {} : { state }), ...(ops === undefined ? {} : { ops }) });
    if (!saved) return json({ error: "Someone else changed this first", current: await loadBundle(id) }, 409);
    return json(await loadBundle(id));
  });
}
