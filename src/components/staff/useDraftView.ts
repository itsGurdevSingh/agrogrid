"use client";

import { useMemo } from "react";
import type { DraftOp } from "@/lib/draft";
import { addDraftOp, useDraft, type DraftState } from "@/store/draftStore";
import { computeDraftView, type DraftView } from "@/store/draftView";
import { useStaff, type StaffContext } from "./useStaff";

type NewOp = DraftOp extends infer T ? (T extends { id: string } ? Omit<T, "id"> : never) : never;

export interface DraftHook extends StaffContext {
  draft: DraftState;
  /** Published and draft worlds. Null until the clock and the signed-in person are known. */
  view: DraftView | null;
  /** Adds an operation to the draft. */
  add: (op: NewOp) => void;
}

/** The operator's draft, applied on the published state. */
export function useDraftView(): DraftHook {
  const staff = useStaff();
  const { substationId, snapshot, ops, user, nowMs, fmt } = staff;
  const draft = useDraft(substationId);
  const view = useMemo(
    () =>
      user === null || nowMs === null
        ? null
        : computeDraftView(snapshot, ops, draft.ops, { id: user.id, name: user.name, role: user.role }, nowMs, fmt.time),
    [snapshot, ops, draft.ops, user, nowMs, fmt],
  );
  return { ...staff, draft, view, add: (op) => void addDraftOp(substationId, op) };
}
