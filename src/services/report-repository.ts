/**
 * Field_Report storage on raw IndexedDB. Metadata and the media Blob are kept
 * together in one record. SSR-safe: nothing touches window, indexedDB,
 * BroadcastChannel or localStorage until a method is called.
 * Requirements: 30.1, 30.2, 30.3, 30.4, 30.5, 30.6, 30.7, 30.8
 */
import { sanitizeReports, type FieldReportMeta } from "../lib/reports";
import { migrateLegacyFeederId } from "../lib/migrate";
import { SEED_SUBSTATIONS } from "../lib/seed";
import type { FeederId } from "../lib/types";

export const REPORT_DB_NAME = "agrogrid-reports";
export const REPORT_STORE_NAME = "reports";
export const REPORT_FEEDER_INDEX = "byFeeder";
export const REPORT_CHANNEL_NAME = "agrogrid-reports";
export const REPORT_PING_KEY = "agrogrid.reports.ping";

export type ReportStorageError = "quota" | "unavailable";

export interface ReportRepository {
  add(meta: FieldReportMeta, media?: Blob): Promise<void>;
  list(): Promise<Array<{ meta: FieldReportMeta; media?: Blob }>>;
  markFeederResolved(feederId: FeederId): Promise<void>;
  clear(): Promise<void>;
  /** Deletes only reports whose (migrated) feeder id is in feederIds. */
  clearForFeeders(feederIds: readonly FeederId[]): Promise<void>;
  subscribe(onChange: () => void): () => void;
}

/** Stored shape: top-level id/feederId serve the key path and index. */
interface StoredReport {
  id: string;
  feederId: string;
  meta: FieldReportMeta;
  media?: Blob;
}

function classify(err: unknown): ReportStorageError {
  const name =
    err !== null && typeof err === "object" && "name" in err
      ? String((err as { name: unknown }).name)
      : "";
  return name === "QuotaExceededError" ? "quota" : "unavailable";
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new DOMException("IndexedDB unavailable", "NotSupportedError"));
      return;
    }
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(REPORT_DB_NAME, 1);
    } catch (e) {
      reject(e);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(REPORT_STORE_NAME)) {
        const store = db.createObjectStore(REPORT_STORE_NAME, {
          keyPath: "id",
        });
        store.createIndex(REPORT_FEEDER_INDEX, "feederId", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () =>
      reject(new DOMException("IndexedDB blocked", "InvalidStateError"));
  });
}

/** Runs fn in a transaction on the reports store and waits for commit. */
async function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => Promise<T>,
): Promise<T> {
  const db = await openDb();
  try {
    const tx = db.transaction(REPORT_STORE_NAME, mode);
    const done = txDone(tx);
    // Avoid unhandled rejection if fn fails first and `done` rejects later.
    done.catch(() => undefined);
    const result = await fn(tx.objectStore(REPORT_STORE_NAME));
    await done;
    return result;
  } finally {
    db.close();
  }
}

function notifyOthers(): void {
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(REPORT_CHANNEL_NAME);
      ch.postMessage("changed");
      ch.close();
      return;
    }
  } catch {
    // fall through to the storage ping
  }
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(REPORT_PING_KEY, String(Date.now()));
    }
  } catch {
    // notification is best effort
  }
}

let sharedRepository: ReportRepository | null = null;

/** Lazily created app-wide repository instance (SSR-safe). */
export function getReportRepository(): ReportRepository {
  if (!sharedRepository) sharedRepository = createReportRepository();
  return sharedRepository;
}

export function createReportRepository(): ReportRepository {
  const knownFeederIds = (): FeederId[] =>
    SEED_SUBSTATIONS.flatMap((s) => s.feeders.map((f) => f.id));

  return {
    async add(meta, media) {
      try {
        const record: StoredReport = {
          id: meta.id,
          feederId: meta.feederId,
          meta,
          ...(media ? { media } : {}),
        };
        await withStore("readwrite", (s) => reqToPromise(s.put(record)));
      } catch (e) {
        throw classify(e);
      }
      notifyOthers();
    },

    async list() {
      let rows: unknown[];
      try {
        rows = await withStore("readonly", (s) => reqToPromise(s.getAll()));
      } catch {
        return [];
      }
      const blobs = new Map<string, Blob>();
      const metas: unknown[] = [];
      for (const row of rows) {
        if (row === null || typeof row !== "object") continue;
        const r = row as Partial<StoredReport>;
        const m = r.meta;
        if (m !== null && typeof m === "object" && typeof m.feederId === "string") {
          metas.push({ ...m, feederId: migrateLegacyFeederId(m.feederId) });
        } else {
          metas.push(m);
        }
        if (r.media instanceof Blob && typeof r.id === "string") {
          blobs.set(r.id, r.media);
        }
      }
      return sanitizeReports(metas, knownFeederIds()).map((meta) => {
        const media = meta.media ? blobs.get(meta.id) : undefined;
        return media ? { meta, media } : { meta };
      });
    },

    async markFeederResolved(feederId) {
      try {
        await withStore("readwrite", async (s) => {
          // Scan all rows so legacy ("F1") records match namespaced ids.
          const rows = (await reqToPromise(s.getAll())) as StoredReport[];
          for (const row of rows) {
            if (
              row.meta &&
              typeof row.meta === "object" &&
              typeof row.feederId === "string" &&
              migrateLegacyFeederId(row.feederId) === feederId
            ) {
              await reqToPromise(
                s.put({
                  ...row,
                  meta: { ...row.meta, faultResolved: true },
                }),
              );
            }
          }
        });
      } catch (e) {
        throw classify(e);
      }
      notifyOthers();
    },

    async clear() {
      try {
        await withStore("readwrite", (s) => reqToPromise(s.clear()));
      } catch (e) {
        throw classify(e);
      }
      notifyOthers();
    },

    async clearForFeeders(feederIds) {
      const targets = new Set<string>(feederIds);
      try {
        await withStore("readwrite", async (s) => {
          const rows = (await reqToPromise(s.getAll())) as StoredReport[];
          for (const row of rows) {
            if (
              typeof row.id === "string" &&
              typeof row.feederId === "string" &&
              targets.has(migrateLegacyFeederId(row.feederId))
            ) {
              await reqToPromise(s.delete(row.id));
            }
          }
        });
      } catch (e) {
        throw classify(e);
      }
      notifyOthers();
    },

    subscribe(onChange) {
      let channel: BroadcastChannel | null = null;
      try {
        if (typeof BroadcastChannel !== "undefined") {
          channel = new BroadcastChannel(REPORT_CHANNEL_NAME);
          channel.onmessage = () => onChange();
        }
      } catch {
        channel = null;
      }
      const onStorage = (e: StorageEvent) => {
        if (e.key === REPORT_PING_KEY) onChange();
      };
      const hasWindow = typeof window !== "undefined";
      if (hasWindow) window.addEventListener("storage", onStorage);
      return () => {
        if (channel) channel.close();
        if (hasWindow) window.removeEventListener("storage", onStorage);
      };
    },
  };
}
