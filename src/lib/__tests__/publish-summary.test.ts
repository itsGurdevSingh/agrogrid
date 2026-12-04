import { describe, expect, it } from "vitest";
import { summarizeDraft } from "../../components/staff/publish-summary";

const fmt = { time: (ms: number) => new Date(ms).toISOString().slice(11, 16), day: () => "Sat" };
const DAY = Date.UTC(2026, 11, 4);
const H = 3_600_000;

describe("publish summary", () => {
  it("groups changes by feeder, adds trimmed feeders, and keeps permits apart", () => {
    const s = summarizeDraft({
      ops: [
        { id: "D1", kind: "RESHAPE", feederId: "A", old: { startMs: DAY + 6 * H, endMs: DAY + 14 * H }, next: { startMs: DAY + 7 * H, endMs: DAY + 15 * H }, direction: "RIGHT" },
        { id: "D1b", kind: "RESHAPE", feederId: "A", old: { startMs: DAY + 7 * H, endMs: DAY + 15 * H }, next: { startMs: DAY + 8 * H, endMs: DAY + 16 * H }, direction: "RIGHT" },
        { id: "D2", kind: "FAULT_LOG", feederId: "A", category: "UNKNOWN", startMs: DAY + 9 * H },
        { id: "D3", kind: "PERMIT_APPROVE", permitId: "P1" },
      ],
      errors: [{ opId: "D2", error: "x" }],
      changes: { A: 0, B: 60 },
      feederIds: ["A", "B", "C"],
      permits: [{ id: "P1", lane: "Canal road" } as never],
      fmt,
      todayStartMs: DAY,
    });
    expect(s.groups.map((g) => g.feederId)).toEqual(["A", "B"]);
    expect(s.groups[0].lines[0].text).toBe("Moved 06:00\u201314:00 \u2192 08:00\u201316:00");
    expect(s.groups[0].lines[0].opIds).toEqual(["D1", "D1b"]);
    expect(s.groups[0].lines[1].error).toBe("x");
    expect(s.groups[1].trimmedOnly).toBe(true);
    expect(s.permits[0].text).toBe("Approve \u00b7 Canal road");
    expect(s.counts).toEqual({ Supply: 1, Fault: 1, Cut: 0, Permit: 1 });
  });
});
