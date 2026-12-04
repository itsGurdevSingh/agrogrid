/**
 * Short feedback messages for staff screens ("Added to draft", "Saved", errors), so every action shows
 * that it happened. Each message can carry one action button, such as Undo.
 */
import { useSyncExternalStore } from "react";

export interface Feedback {
  id: number;
  kind: "done" | "error";
  title: string;
  detail?: string;
  action?: { label: string; run: () => void };
}

const LIFETIME_MS = { done: 4500, error: 8000 } as const;
const MAX_SHOWN = 2;

let items: Feedback[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function emit(): void {
  for (const l of Array.from(listeners)) l();
}

export function dismissFeedback(id: number): void {
  const t = timers.get(id);
  if (t !== undefined) clearTimeout(t);
  timers.delete(id);
  items = items.filter((i) => i.id !== id);
  emit();
}

export function notify(kind: Feedback["kind"], title: string, extra: { detail?: string; action?: Feedback["action"] } = {}): void {
  const id = nextId++;
  items = [...items, { id, kind, title, ...extra }].slice(-MAX_SHOWN);
  emit();
  if (typeof window !== "undefined") timers.set(id, setTimeout(() => dismissFeedback(id), LIFETIME_MS[kind]));
}

const EMPTY: Feedback[] = [];

export function useFeedback(): Feedback[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => items,
    () => EMPTY,
  );
}
