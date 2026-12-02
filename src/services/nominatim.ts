/**
 * Nominatim place-search client (R25). Side effects (fetch, clock, sleep) are
 * injected. Sends only on explicit submit, at most one request per second,
 * caches results in memory, and never rejects.
 */
import {
  MAX_RESULT_LIMIT,
  MIN_REQUEST_INTERVAL_MS,
  buildNominatimUrl,
  cacheKey,
  nextAllowedTime,
  normalizeQuery,
} from "@/lib/place-search";

export interface PlaceResult {
  name: string;
  lat: number;
  lon: number;
}

export type PlaceSearchOutcome =
  | { kind: "results"; results: PlaceResult[]; cached: boolean }
  | { kind: "empty" }
  | { kind: "unavailable" }
  | { kind: "ignored" };

export interface NominatimDeps {
  fetch: typeof fetch;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  timeoutMs?: number;
}

export interface NominatimClient {
  /**
   * Search for a place. `acceptLanguage` (for example "en" or "pa") is sent as
   * the Accept-Language header. Browsers cannot set User-Agent, so it is not sent.
   */
  submit(text: string, acceptLanguage?: string): Promise<PlaceSearchOutcome>;
}

export const DEFAULT_TIMEOUT_MS = 10_000;

function parseResults(body: unknown): PlaceResult[] | null {
  if (!Array.isArray(body)) return null;
  const out: PlaceResult[] = [];
  for (const item of body) {
    if (typeof item !== "object" || item === null) continue;
    const rec = item as Record<string, unknown>;
    const lat = Number(rec.lat);
    const lon = Number(rec.lon);
    const name = rec.display_name ?? rec.name;
    if (typeof name !== "string" || name.length === 0) continue;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    out.push({ name, lat, lon });
    if (out.length >= MAX_RESULT_LIMIT) break;
  }
  return out;
}

export function createNominatimClient(deps: NominatimDeps): NominatimClient {
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const cache = new Map<string, PlaceResult[]>();
  let lastRequestMs: number | null = null;
  // Serialises requests so the 1 request/second spacing holds under concurrency.
  let queue: Promise<unknown> = Promise.resolve();

  async function run(text: string, acceptLanguage?: string): Promise<PlaceSearchOutcome> {
    try {
      const lang = acceptLanguage?.trim();
      const key = lang ? `${cacheKey(text)}|${lang}` : cacheKey(text);
      const hit = cache.get(key);
      if (hit) {
        return hit.length > 0
          ? { kind: "results", results: hit.map((r) => ({ ...r })), cached: true }
          : { kind: "empty" };
      }

      const wait = nextAllowedTime(lastRequestMs, deps.now(), MIN_REQUEST_INTERVAL_MS) - deps.now();
      if (wait > 0) await deps.sleep(wait);
      lastRequestMs = deps.now();

      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error("timeout"));
        }, timeoutMs);
      });
      try {
        const headers: Record<string, string> = { Accept: "application/json" };
        if (lang) headers["Accept-Language"] = lang;
        const request = (async () => {
          const res = await deps.fetch(buildNominatimUrl(text.trim()), {
            headers,
            signal: controller.signal,
          });
          if (!res.ok) return null;
          return parseResults((await res.json()) as unknown);
        })();
        // Avoid an unhandled rejection if the timeout wins the race.
        request.catch(() => undefined);
        const parsed = await Promise.race([request, timeout]);
        if (parsed === null) return { kind: "unavailable" };
        cache.set(key, parsed);
        return parsed.length > 0
          ? { kind: "results", results: parsed.map((r) => ({ ...r })), cached: false }
          : { kind: "empty" };
      } finally {
        if (timer !== undefined) clearTimeout(timer);
      }
    } catch {
      return { kind: "unavailable" };
    }
  }

  return {
    submit(text: string, acceptLanguage?: string): Promise<PlaceSearchOutcome> {
      if (typeof text !== "string" || normalizeQuery(text).length === 0) {
        return Promise.resolve({ kind: "ignored" });
      }
      const result = queue.then(() => run(text, acceptLanguage));
      queue = result.catch(() => undefined);
      return result;
    },
  };
}

/**
 * App-wide shared client so the 1 request/second limit holds across all
 * callers. Dependencies are resolved lazily so importing this module is safe
 * during server rendering.
 */
export const nominatimClient: NominatimClient = createNominatimClient({
  fetch: (input, init) => globalThis.fetch(input, init),
  now: () => Date.now(),
  sleep: (ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
});
