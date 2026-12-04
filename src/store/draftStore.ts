import { useSyncExternalStore } from "react";
import type { DraftOp } from "@/lib/draft";
import { createPersistedStore, type PersistedStore } from "./persistedStore";

/**
 * The operator's unpublished changes, kept on this computer only (`agrogrid.draft.v1.<substationId>`).
 * Operations are replayed on the published state every time, so the draft stays consistent.
 */
export interface DraftState {
  ops: DraftOp[];
  /** Operations that were undone and can come back. */
  redo: DraftOp[];
  seq: number;
}

const EMPTY: DraftState = { ops: [], redo: [], seq: 1 };

function parse(raw: string | null): DraftState {
  if (raw === null) return EMPTY;
  try {
    const v = JSON.parse(raw) as Partial<DraftState> | null;
    if (v === null || typeof v !== "object") return EMPTY;
    return {
      ops: Array.isArray(v.ops) ? v.ops : [],
      redo: Array.isArray(v.redo) ? v.redo : [],
      seq: typeof v.seq === "number" && Number.isFinite(v.seq) ? v.seq : 1,
    };
  } catch {
    return EMPTY;
  }
}

const stores = new Map<string, PersistedStore<DraftState>>();

function storeFor(substationId: string): PersistedStore<DraftState> {
  let s = stores.get(substationId);
  if (s === undefined) {
    s = createPersistedStore<DraftState>({
      key: `agrogrid.draft.v1.${substationId}`,
      initial: EMPTY,
      parse,
      serialize: (v) => JSON.stringify(v),
    });
    stores.set(substationId, s);
  }
  return s;
}

export const getDraft = (substationId: string): DraftState => storeFor(substationId).getSnapshot();

export function useDraft(substationId: string): DraftState {
  const store = storeFor(substationId);
  return useSyncExternalStore(
    (l) => store.subscribe(l),
    () => store.getSnapshot(),
    () => store.getServerSnapshot(),
  );
}

type NewOp = DraftOp extends infer T ? (T extends { id: string } ? Omit<T, "id"> : never) : never;

/** Adds an operation to the end of the draft and returns its id. */
export function addDraftOp(substationId: string, op: NewOp): string {
  const store = storeFor(substationId);
  const cur = store.getSnapshot();
  const id = `D${cur.seq}`;
  store.set({ ops: [...cur.ops, { ...op, id } as DraftOp], redo: [], seq: cur.seq + 1 });
  return id;
}

export function removeDraftOp(substationId: string, opId: string): void {
  const store = storeFor(substationId);
  const cur = store.getSnapshot();
  store.set({ ...cur, ops: cur.ops.filter((o) => o.id !== opId), redo: [] });
}

export function undoDraft(substationId: string): void {
  const store = storeFor(substationId);
  const cur = store.getSnapshot();
  const last = cur.ops[cur.ops.length - 1];
  if (last !== undefined) store.set({ ...cur, ops: cur.ops.slice(0, -1), redo: [...cur.redo, last] });
}

export function redoDraft(substationId: string): void {
  const store = storeFor(substationId);
  const cur = store.getSnapshot();
  const next = cur.redo[cur.redo.length - 1];
  if (next !== undefined) store.set({ ...cur, ops: [...cur.ops, next], redo: cur.redo.slice(0, -1) });
}

export function discardDraft(substationId: string): void {
  const store = storeFor(substationId);
  store.set({ ...store.getSnapshot(), ops: [], redo: [] });
}
