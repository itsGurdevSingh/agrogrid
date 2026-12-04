"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { MS_PER_DAY } from "@/lib/schedule-engine";
import type { BlockId, FeederId } from "@/lib/types";
import { getReportRepository } from "@/services/report-repository";
import { notify } from "@/store/feedbackStore";
import { previewRotation, resetToSeed, rotateShift, setClock } from "@/store/substationStore";
import { Message, QuickTimeField, SegmentedField } from "./forms";
import { useStaff } from "./useStaff";

const SLOTS: readonly BlockId[] = ["A", "B", "C", "IDLE"];
const SLOT_TEXT: Record<BlockId, string> = {
  A: "Block A, 06:00 to 14:00",
  B: "Block B, 14:00 to 22:00",
  C: "Block C, 22:00 to 06:00",
  IDLE: "Rest",
};

/** Rotation of the default blocks: who holds which block now and after one step, with an inline confirm. */
export function RotationPanel() {
  const { substationId, snapshot } = useStaff();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { feeders, faults, rotation } = snapshot.state;
  const next = previewRotation(snapshot);
  const nameOf = (id: FeederId): string => feeders[id]?.name.en ?? id;
  const faulted = Object.keys(feeders).filter((id) => faults.some((f) => f.feederId === id && !f.resolved));

  const rotate = () => {
    const r = rotateShift(substationId, faulted.length > 0);
    if (r.ok) {
      setConfirming(false);
      setError(null);
      notify("done", "Rotation moved one step", { detail: "Applied at once. Farmers see the new blocks." });
    } else setError(r.message);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-left">
          <caption className="sr-only">Who holds each block now and after the rotation</caption>
          <thead>
            <tr className="t-label text-muted">
              <th className="py-2 pr-3 font-normal">Block</th>
              <th className="py-2 pr-3 font-normal">Now</th>
              <th className="py-2 font-normal">After rotating</th>
            </tr>
          </thead>
          <tbody>
            {SLOTS.map((slot, i) => (
              <tr key={slot} className="border-t border-line">
                <th scope="row" className="t-small py-2.5 pr-3 font-normal tabular-nums text-muted">
                  {SLOT_TEXT[slot]}
                </th>
                <td className="t-small py-2.5 pr-3 text-ink">{nameOf(rotation.slots[i])}</td>
                <td className="t-small py-2.5 font-semibold text-ink">{nameOf(next.slots[i])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {confirming ? (
        <div className="rise-in flex flex-col gap-3 rounded-[10px] bg-soft p-3.5">
          <p className="t-row text-ink">Rotate every feeder one step?</p>
          <p className="t-small text-muted">
            This applies at once, not through the draft.
            {faulted.length > 0 ? ` ${faulted.map(nameOf).join(", ")} still ${faulted.length === 1 ? "has" : "have"} an open fault and stays in fault.` : ""}
          </p>
          <Message error={error} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={rotate}>{faulted.length > 0 ? "Rotate anyway" : "Yes, rotate"}</Button>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" className="w-fit" onClick={() => setConfirming(true)}>
          Rotate one step
        </Button>
      )}
    </div>
  );
}

const SPEEDS = ["1", "10", "60"] as const;

/** Demo clock: device time, or a fixed start time that runs at a chosen speed. */
export function DemoClockPanel() {
  const { substationId, snapshot, nowMs, fmt } = useStaff();
  const clock = snapshot.state.demoClock;
  const [mode, setMode] = useState<"device" | "fixed">(clock.mode);
  const [dayStart] = useState(() => Math.floor((nowMs ?? 0) / MS_PER_DAY) * MS_PER_DAY);
  const [startMs, setStartMs] = useState(clock.mode === "fixed" ? clock.fixedAtMs : dayStart + 6 * 3_600_000);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(
    clock.mode === "fixed" && SPEEDS.includes(String(clock.speedMultiplier) as (typeof SPEEDS)[number]) ? (String(clock.speedMultiplier) as (typeof SPEEDS)[number]) : "1",
  );
  const [error, setError] = useState<string | null>(null);

  const apply = () => {
    const r = mode === "device" ? setClock(substationId, { mode: "device" }) : setClock(substationId, { mode: "fixed", fixedAtMs: startMs, speedMultiplier: Number(speed) });
    if (r.ok) {
      setError(null);
      notify("done", mode === "device" ? "Clock follows this device again" : `Clock set to ${fmt.day(startMs)}, ${fmt.time(startMs)} at ${speed}x`);
    } else setError(r.message);
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="t-small tabular-nums text-ink">
        Now: {nowMs === null ? "" : `${fmt.day(nowMs)}, ${fmt.time(nowMs)}`} ({clock.mode === "device" ? "device time" : `demo time, ${clock.speedMultiplier}x`})
      </p>
      <SegmentedField
        label="Clock"
        value={mode}
        onChange={setMode}
        options={[
          { value: "device", label: "Device time", detail: "Real time" },
          { value: "fixed", label: "Demo time", detail: "Start at a chosen time" },
        ]}
      />
      {mode === "fixed" && (
        <>
          <QuickTimeField
            label="Start at"
            valueMs={startMs}
            onChange={setStartMs}
            baseMs={dayStart}
            presets={[
              { label: "06:00", minutes: 360 },
              { label: "13:30", minutes: 810 },
              { label: "21:30", minutes: 1290 },
            ]}
            describe={(ms) => `${fmt.day(ms)}, ${fmt.time(ms)}`}
          />
          <SegmentedField label="Speed" value={speed} onChange={setSpeed} options={SPEEDS.map((s) => ({ value: s, label: `${s}x` }))} />
        </>
      )}
      <Message error={error} />
      <Button className="w-fit" onClick={apply}>
        Apply clock
      </Button>
    </div>
  );
}

/** Restores the seed feeders, faults, rotation and clock of this substation, with an inline confirm. */
export function DemoResetPanel() {
  const { substationId, snapshot } = useStaff();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const reset = async () => {
    setBusy(true);
    const feederIds = Object.keys(snapshot.state.feeders);
    const r = resetToSeed(substationId);
    if (!r.ok) {
      setBusy(false);
      notify("error", "Not reset", { detail: r.message });
      return;
    }
    try {
      await getReportRepository().clearForFeeders(feederIds);
      notify("done", "Demo data restored", { detail: "Feeders, faults, rotation and clock are back to the start." });
    } catch {
      notify("error", "Demo data restored, but farmer reports could not be cleared");
    }
    setBusy(false);
    setConfirming(false);
  };

  return confirming ? (
    <div className="rise-in flex flex-col gap-3 rounded-[10px] bg-soft p-3.5">
      <p className="t-row text-ink">Restore the start of the demo?</p>
      <p className="t-small text-muted">Faults, scheduled cuts, rotation and the clock go back to the start. Farmers see it at once.</p>
      <div className="flex flex-wrap gap-2">
        <Button loading={busy} loadingText="Restoring..." onClick={() => void reset()}>
          Yes, restore
        </Button>
        <Button variant="outline" onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
    </div>
  ) : (
    <Button variant="outline" className="w-fit" onClick={() => setConfirming(true)}>
      Restore feeders and faults
    </Button>
  );
}
