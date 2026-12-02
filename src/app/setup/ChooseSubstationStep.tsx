"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { computeNow, localizeNumerals } from "@/lib/clock";
import { formatDuration } from "@/lib/format-time";
import { projectedStartTime } from "@/lib/schedule-engine";
import { SEED_SUBSTATIONS } from "@/lib/seed";
import { nowSummary } from "@/lib/summary";
import { matchingSubstations, rankSubstations, type RankedSubstation } from "@/lib/substation-rank";
import type { CompensationWindow, DemoSubstation, FeederId, FeederStatus } from "@/lib/types";
import {
  getEffectiveStatuses,
  getQueueOrder,
  peekSubstationSnapshot,
} from "@/store/substationStore";
import type { SetupStepProps } from "./types";

const TICK_MS = 5000;

/** Device time at second resolution, refreshed every few seconds. Null on the server. */
function subscribeTick(listener: () => void): () => void {
  const timer = setInterval(listener, TICK_MS);
  return () => clearInterval(timer);
}
function getRealNow(): number {
  return Math.floor(Date.now() / 1000) * 1000;
}
function getServerNow(): null {
  return null;
}

interface PowerNow {
  feederId: FeederId;
  status: Extract<FeederStatus, "ACTIVE" | "COMPENSATION">;
  remainingMinutes: number;
}

/** The feeder with power now in one substation, read without subscribing. Null when none. */
function powerNowFor(substationId: string, realNowMs: number): PowerNow | null {
  const snapshot = peekSubstationSnapshot(substationId);
  if (snapshot === null) return null;
  const { state } = snapshot;
  const nowMs = computeNow(state.demoClock, realNowMs);
  const statuses = getEffectiveStatuses(snapshot, nowMs);
  const queue = getQueueOrder(snapshot, nowMs);
  const compensation: Record<FeederId, CompensationWindow | undefined> = {};
  const projected: Record<FeederId, number> = {};
  for (const id of Object.keys(state.feeders)) {
    compensation[id] = state.compensation[id];
    projected[id] = projectedStartTime(id, state.rotation, nowMs);
  }
  const first = nowSummary(statuses, compensation, queue, projected, nowMs).active[0];
  if (first === undefined) return null;
  const status = statuses[first.feederId] === "COMPENSATION" ? "COMPENSATION" : "ACTIVE";
  return { feederId: first.feederId, status, remainingMinutes: first.remainingMinutes };
}

/** Setup step 3: pick the substation. Never auto-selects (Requirement 45.10). */
export function ChooseSubstationStep({ state, update, next, headingRef }: SetupStepProps) {
  const { lang, t } = useLanguage();
  const realNowMs = useSyncExternalStore<number | null>(subscribeTick, getRealNow, getServerNow);

  const { rows, noneServing } = useMemo(() => {
    const hasCriteria = state.villageRef !== null || state.pinCode !== null;
    const matches = hasCriteria
      ? matchingSubstations(SEED_SUBSTATIONS, {
          villageId: state.villageRef ?? undefined,
          pinCode: state.pinCode ?? undefined,
        })
      : [...SEED_SUBSTATIONS];
    const noMatch = hasCriteria && matches.length === 0;
    const listed: readonly DemoSubstation[] = noMatch ? SEED_SUBSTATIONS : matches;
    return {
      rows: rankSubstations(listed, state.referencePosition),
      noneServing: noMatch,
    };
  }, [state.villageRef, state.pinCode, state.referencePosition]);

  const num = (text: string): string => localizeNumerals(text, lang);

  const choose = (id: string): void => {
    update({ substationId: id });
    next();
  };

  const servedLine = (s: DemoSubstation): string => {
    const villages = s.villages.map((v) => v.name[lang]).join(", ");
    const pins = num(s.pinCodes.join(", "));
    return `${villages} · ${pins}`;
  };

  const renderPower = (id: string) => {
    if (realNowMs === null) {
      return <span className="tabular-nums text-muted">{t("time.placeholder")}</span>;
    }
    const power = powerNowFor(id, realNowMs);
    const feederName = (sub: DemoSubstation, feederId: FeederId): string =>
      sub.feeders.find((f) => f.id === feederId)?.name[lang] ?? feederId;
    if (power === null) {
      return (
        <span className="flex min-w-0 items-center gap-2 text-muted">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-dot-queued" />
          <span className="min-w-0 break-words">{t("substation.noPower")}</span>
        </span>
      );
    }
    const sub = SEED_SUBSTATIONS.find((s) => s.id === id);
    const name = sub ? feederName(sub, power.feederId) : power.feederId;
    return (
      <span className="flex min-w-0 items-center gap-2 text-foreground">
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${
            power.status === "COMPENSATION" ? "bg-dot-compensation" : "bg-dot-active"
          }`}
        />
        <span className="min-w-0 break-words tabular-nums">
          {t("summary.powerNow")}: {name} · {num(formatDuration(power.remainingMinutes, lang))}
        </span>
      </span>
    );
  };

  const renderRow = ({ substation: s, distanceKm }: RankedSubstation) => {
    const selected = state.substationId === s.id;
    return (
      <li key={s.id} role="presentation">
        <button
          type="button"
          role="radio"
          aria-checked={selected}
          onClick={() => choose(s.id)}
          className={`flex min-h-16 w-full min-w-0 flex-col gap-1 rounded-lg border px-4 py-3 text-left text-[15px] ${
            selected
              ? "border-foreground bg-surface-2"
              : "border-border bg-surface hover:bg-surface-2"
          }`}
        >
          <span className="flex min-w-0 items-start justify-between gap-3">
            <span className="min-w-0 break-words font-semibold text-foreground">{s.name[lang]}</span>
            <span
              aria-hidden="true"
              className={`mt-1 h-4 w-4 shrink-0 rounded-full border ${
                selected ? "border-foreground bg-foreground" : "border-border"
              }`}
            />
          </span>
          <span className="min-w-0 break-words text-sm text-muted">{servedLine(s)}</span>
          <span className="flex min-w-0 flex-wrap gap-x-3 gap-y-1 text-sm tabular-nums text-muted">
            <span>{t("substation.feederCount", { n: num(String(s.feeders.length)) })}</span>
            {distanceKm !== undefined && (
              <span>{t("substation.distance", { km: num(distanceKm.toFixed(1)) })}</span>
            )}
          </span>
          <span className="min-w-0 text-sm">{renderPower(s.id)}</span>
        </button>
      </li>
    );
  };

  return (
    <section className="min-w-0 space-y-6">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="break-words text-xl font-semibold text-foreground outline-none md:text-2xl"
      >
        {t("setup.title.substation")}
      </h1>

      {noneServing && (
        <p role="status" className="break-words text-[15px] text-foreground">
          {t("substation.noneServing")}
        </p>
      )}

      <ul role="radiogroup" aria-label={t("setup.title.substation")} className="space-y-3">
        {rows.map(renderRow)}
      </ul>
    </section>
  );
}

export default ChooseSubstationStep;
