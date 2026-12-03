"use client";

import { useMemo } from "react";
import { useNow } from "@/hooks/useNow";
import { useSubstationId } from "@/hooks/useSelectedSubstation";
import { useSubstation } from "@/hooks/useSubstation";
import { formatDateTime, formatDayLabel, formatDuration, formatTime } from "@/lib/format-time";
import type { StaffUser } from "@/lib/staff-auth";
import { useOps, useStaffSession, type OpsState } from "@/store/opsStore";
import type { SubstationSnapshot } from "@/store/substationStore";

/** English, 24-hour formatters for staff screens (staff screens are not translated). */
export interface StaffFormat {
  time: (ms: number) => string;
  dateTime: (ms: number) => string;
  day: (ms: number) => string;
  duration: (min: number) => string;
}

export const STAFF_FORMAT: StaffFormat = {
  time: (ms) => formatTime(ms, "24h", "en", 0),
  dateTime: (ms) => formatDateTime(ms, "24h", "en", 0),
  day: (ms) => formatDayLabel(ms, "en", 0),
  duration: (min) => formatDuration(min, "en"),
};

export interface StaffContext {
  /** Signed-in person, or null when nobody (or someone from another substation) is signed in. */
  user: StaffUser | null;
  substationId: string;
  snapshot: SubstationSnapshot;
  ops: OpsState;
  /** Simulated now; null on the server and during hydration. */
  nowMs: number | null;
  fmt: StaffFormat;
}

/** Everything a staff screen needs: the signed-in person, the substation, staff data and the clock. */
export function useStaff(): StaffContext {
  const substationId = useSubstationId();
  const session = useStaffSession();
  const snapshot = useSubstation(substationId);
  const ops = useOps(substationId);
  const nowMs = useNow();
  const user = useMemo(
    () =>
      session !== null && session.substationId === substationId
        ? (ops.users.find((u) => u.id === session.userId) ?? null)
        : null,
    [session, substationId, ops.users],
  );
  return { user, substationId, snapshot, ops, nowMs, fmt: STAFF_FORMAT };
}

/** Feeder name in English. */
export function feederLabel(snapshot: SubstationSnapshot, feederId: string): string {
  return snapshot.state.feeders[feederId]?.name.en ?? feederId;
}
