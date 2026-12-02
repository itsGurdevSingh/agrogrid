/**
 * PIN_Code lookup client (R44). Side effects (fetch, clock, storage) are
 * injected. Sends one GET per uncached valid PIN_Code, caches successful
 * results, falls back to Seed_Data on any failure, and never rejects.
 * Only the PIN_Code is placed in the request URL; no headers are sent so the
 * request stays a CORS "simple" request.
 */
import {
  normalizePinCode,
  parsePinLookupResponse,
  parsePinLookupResult,
  serializePinLookupResult,
  validatePinCode,
  type PinLookupResult,
} from "@/lib/pincode";
import type { DemoSubstation, SeedVillage } from "@/lib/types";

export type PinLookupOutcome =
  | { kind: "result"; result: PinLookupResult; cached: boolean }
  | { kind: "seed-fallback"; district: string; villages: SeedVillage[] }
  | { kind: "not-found" }
  | { kind: "in-progress" };

export interface PinLookupDeps {
  fetch: typeof fetch;
  now: () => number;
  timeoutMs?: number;
  storage?: Storage | null;
}

export interface PinLookupClient {
  lookup(pinCode: string, substations: readonly DemoSubstation[]): Promise<PinLookupOutcome>;
}

export const PIN_LOOKUP_TIMEOUT_MS = 8_000;
export const PIN_CACHE_KEY_PREFIX = "agrogrid.pincode.v1.";
export const PIN_API_BASE_URL = "https://api.postalpincode.in/pincode/";

type Settled = Exclude<PinLookupOutcome, { kind: "in-progress" }>;

function seedFallback(pin: string, substations: readonly DemoSubstation[]): Settled {
  const serving = substations.filter((s) => s.pinCodes.includes(pin));
  if (serving.length === 0) return { kind: "not-found" };
  const seen = new Set<string>();
  const villages: SeedVillage[] = [];
  for (const s of serving) {
    for (const v of s.villages) {
      if (seen.has(v.id)) continue;
      seen.add(v.id);
      villages.push({ ...v });
    }
  }
  return { kind: "seed-fallback", district: serving[0].district.en, villages };
}

export function createPinLookupClient(deps: PinLookupDeps): PinLookupClient {
  const timeoutMs = deps.timeoutMs ?? PIN_LOOKUP_TIMEOUT_MS;
  const inFlight = new Map<string, Promise<Settled>>();

  function readCache(pin: string): PinLookupResult | null {
    const key = PIN_CACHE_KEY_PREFIX + pin;
    try {
      const raw = deps.storage?.getItem(key);
      if (typeof raw !== "string") return null;
      const parsed = parsePinLookupResult(raw);
      if (parsed === null) {
        // R44.11: discard only this malformed entry.
        try {
          deps.storage?.removeItem(key);
        } catch {
          /* ignore */
        }
      }
      return parsed;
    } catch {
      return null;
    }
  }

  function writeCache(pin: string, result: PinLookupResult): void {
    try {
      deps.storage?.setItem(PIN_CACHE_KEY_PREFIX + pin, serializePinLookupResult(result));
    } catch {
      /* quota or privacy mode: skip caching */
    }
  }

  async function fetchLive(pin: string): Promise<PinLookupResult | null> {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error("timeout"));
      }, timeoutMs);
    });
    try {
      const request = (async () => {
        const res = await deps.fetch(PIN_API_BASE_URL + pin, { signal: controller.signal });
        if (!res.ok) return null;
        return parsePinLookupResponse((await res.json()) as unknown);
      })();
      // Avoid an unhandled rejection if the timeout wins the race.
      request.catch(() => undefined);
      return await Promise.race([request, timeout]);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  async function run(pin: string, substations: readonly DemoSubstation[]): Promise<Settled> {
    try {
      const cached = readCache(pin);
      if (cached) return { kind: "result", result: cached, cached: true };
      let live: PinLookupResult | null = null;
      try {
        live = await fetchLive(pin);
      } catch {
        live = null;
      }
      if (live) {
        writeCache(pin, live);
        return { kind: "result", result: live, cached: false };
      }
      return seedFallback(pin, substations);
    } catch {
      return { kind: "not-found" };
    }
  }

  return {
    lookup(pinCode: string, substations: readonly DemoSubstation[]): Promise<PinLookupOutcome> {
      try {
        const pin = normalizePinCode(typeof pinCode === "string" ? pinCode : "");
        if (!validatePinCode(pin)) return Promise.resolve({ kind: "not-found" });
        if (inFlight.has(pin)) return Promise.resolve({ kind: "in-progress" });
        const promise = run(pin, substations).finally(() => {
          inFlight.delete(pin);
        });
        inFlight.set(pin, promise);
        return promise;
      } catch {
        return Promise.resolve({ kind: "not-found" });
      }
    },
  };
}

/**
 * App-wide shared client. Dependencies are resolved lazily so importing this
 * module is safe during server rendering; storage is read on each call and is
 * null when `window` is unavailable or access is blocked.
 */
export const pinLookupClient: PinLookupClient = createPinLookupClient({
  fetch: (input, init) => globalThis.fetch(input, init),
  now: () => Date.now(),
  get storage(): Storage | null {
    try {
      return typeof window === "undefined" ? null : window.localStorage;
    } catch {
      return null;
    }
  },
});
