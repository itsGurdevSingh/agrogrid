"use client";

import { useMemo, useSyncExternalStore } from "react";
import { buildFeederViews, type FeederView } from "@/lib/feeder-view";
import { permitCuts } from "@/lib/permits";
import { resolveBlockForTime } from "@/lib/schedule-engine";
import { applySupplyEdits } from "@/lib/supply-plan";
import type { FeederId } from "@/lib/types";
import { useOps } from "@/store/opsStore";
import { getEffectiveStatuses, getQueueOrder } from "@/store/substationStore";
import {
  filterWatchlistBySubstation,
  getServerWatchlist,
  getWatchlist,
  subscribeWatchlist,
} from "@/store/watchlistStore";
import { useNow } from "./useNow";
import { useSubstationId } from "./useSelectedSubstation";
import { useSubstation } from "./useSubstation";

export interface FeederViews {
  /** Simulated now (epoch ms); null on the server and during hydration. */
  nowMs: number | null;
  /** Every feeder of the selected substation, in Queue_Order. */
  all: FeederView[];
  /** Followed feeders of this substation, in Queue_Order. */
  followed: FeederView[];
  followedIds: ReadonlySet<FeederId>;
}

const EMPTY_SET: ReadonlySet<FeederId> = new Set<FeederId>();

/**
 * Feeder view models for the selected substation, recomputed each tick.
 * `all` is empty until the clock is available on the client.
 */
export function useFeederViews(): FeederViews {
  const substationId = useSubstationId();
  const snapshot = useSubstation(substationId);
  const ops = useOps(substationId);
  const nowMs = useNow();
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlist, getServerWatchlist);

  return useMemo<FeederViews>(() => {
    if (nowMs === null) {
      return { nowMs, all: [], followed: [], followedIds: EMPTY_SET };
    }
    const { state } = snapshot;
    // Farmers only see what the operator set: supply edits and approved permits.
    const edited = applySupplyEdits(getEffectiveStatuses(snapshot, nowMs), state.compensation, ops.edits, nowMs);
    const built = buildFeederViews({
      feeders: state.feeders,
      rotation: state.rotation,
      statuses: edited.statuses,
      faults: state.faults,
      compensation: edited.compensation,
      plannedCuts: [...(state.plannedCuts ?? []), ...permitCuts(ops.permits, nowMs)],
      order: getQueueOrder(snapshot, nowMs),
      nowMs,
    });
    const blockEndMs = resolveBlockForTime(nowMs).endMs;
    const all = built.map((v) => {
      const until = edited.removedUntilMs[v.feeder.id];
      // A removed window inside the feeder's own block: power returns when the window ends.
      return until !== undefined && v.status === "QUEUED" && until < blockEndMs ? { ...v, nextStartMs: until } : v;
    });
    const followedIds = new Set<FeederId>(filterWatchlistBySubstation(watchlist, substationId));
    return {
      nowMs,
      all,
      followed: all.filter((v) => followedIds.has(v.feeder.id)),
      followedIds,
    };
  }, [snapshot, ops, nowMs, watchlist, substationId]);
}


