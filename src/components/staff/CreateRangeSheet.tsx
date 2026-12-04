"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import type { TimeSpan } from "@/lib/intervals";
import { DateTimeField, Message, SegmentedField, TextField } from "./forms";
import type { Tool } from "./ScheduleGrid";
import { feederLabel } from "./useStaff";
import { useDraftView } from "./useDraftView";

/** Small form that opens after you drag a range with the Fault, Permit or Cut tool. Adds to the draft. */
export function CreateRangeSheet({ tool, feederId, span, onClose }: { tool: Tool; feederId: string; span: TimeSpan; onClose: () => void }) {
  const { snapshot, add, fmt } = useDraftView();
  const [editTime, setEditTime] = useState(false);
  const ids = Object.keys(snapshot.state.feeders);
  const [feeder, setFeeder] = useState(feederId);
  const [startMs, setStartMs] = useState(span.startMs);
  const [endMs, setEndMs] = useState(span.endMs);
  const [category, setCategory] = useState<"KNOWN" | "UNKNOWN">("KNOWN");
  const [text, setText] = useState("");
  const [lane, setLane] = useState("");
  const [error, setError] = useState<string | null>(null);

  const title = tool === "fault" ? "Add a fault to the draft" : tool === "permit" ? "Add permit work to the draft" : "Add a scheduled cut to the draft";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!(endMs > startMs)) {
      setError("The end must be after the start");
      return;
    }
    if (tool === "fault") {
      if (category === "KNOWN" && text.trim() === "") {
        setError("Write the cause of a known fault");
        return;
      }
      add({
        kind: "FAULT_LOG",
        feederId: feeder,
        category,
        startMs,
        ...(category === "KNOWN" ? { reason: text.trim(), etaMs: endMs } : {}),
      });
    } else if (tool === "cut") {
      add({ kind: "CUT_ADD", feederId: feeder, startMs, endMs, ...(text.trim() ? { note: text.trim() } : {}) });
    } else {
      if (lane.trim() === "" || text.trim() === "") {
        setError("Write the lane and the reason");
        return;
      }
      add({ kind: "PERMIT_CREATE", feederIds: [feeder], lane: lane.trim(), reason: text.trim(), startMs, endMs });
    }
    onClose();
  };

  return (
    <Sheet open onClose={onClose} title={title}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <SegmentedField label="Feeder" value={feeder} onChange={setFeeder} options={ids.map((id) => ({ value: id, label: feederLabel(snapshot, id) }))} />
        {tool === "fault" && (
          <SegmentedField
            label="What is known"
            value={category}
            onChange={setCategory}
            options={[
              { value: "KNOWN", label: "Cause and repair time" },
              { value: "UNKNOWN", label: "Cause not found yet" },
            ]}
          />
        )}
        <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-[10px] bg-soft px-3 py-2">
          <span className="t-small min-w-0 flex-1 break-words tabular-nums text-ink">
            {fmt.day(startMs)}, {fmt.time(startMs)}
            {tool !== "fault" || category === "KNOWN" ? ` to ${fmt.time(endMs)} (${fmt.duration(Math.max(0, Math.round((endMs - startMs) / 60_000)))})` : " onwards"}
          </span>
          <button type="button" onClick={() => setEditTime((v) => !v)} className="t-control min-h-11 rounded-lg px-3 text-ink hover:bg-line">
            {editTime ? "Done" : "Change time"}
          </button>
        </div>
        {editTime && (
          <div className="rise-in grid gap-4 md:grid-cols-2">
            <DateTimeField label={tool === "fault" ? "Started at" : "From"} valueMs={startMs} onChange={setStartMs} />
            {(tool !== "fault" || category === "KNOWN") && <DateTimeField label={tool === "fault" ? "Power back by" : "To"} valueMs={endMs} onChange={setEndMs} />}
          </div>
        )}
        {tool === "permit" && <TextField label="Lane or place" value={lane} onChange={setLane} placeholder="For example: canal road" />}
        {(tool !== "fault" || category === "KNOWN") && (
          <TextField
            label={tool === "fault" ? "Cause" : tool === "permit" ? "Reason" : "Note (optional)"}
            value={text}
            onChange={setText}
            placeholder={tool === "fault" ? "For example: fallen pole" : tool === "permit" ? "For example: moving a pole" : "For example: load shedding"}
          />
        )}
        <p className="t-small text-muted">Added to your draft. Farmers see it after you publish.</p>
        <Message error={error} />
        <Button type="submit" className="w-full">
          Add to draft
        </Button>
        <Button variant="panel" className="w-full" onClick={onClose}>
          Cancel
        </Button>
      </form>
    </Sheet>
  );
}
