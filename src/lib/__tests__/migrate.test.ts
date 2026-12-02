import { describe, expect, it } from "vitest";
import { migrateLegacyFeederId } from "../migrate";
import { DEFAULT_SUBSTATION_ID } from "../seed";

describe("migrateLegacyFeederId", () => {
  it.each(["F1", "F2", "F3", "F4"])("maps %s to the default-substation id", (id) => {
    expect(migrateLegacyFeederId(id)).toBe(`${DEFAULT_SUBSTATION_ID}-${id}`);
  });

  it("returns already-prefixed ids unchanged", () => {
    const prefixed = `${DEFAULT_SUBSTATION_ID}-F1`;
    expect(migrateLegacyFeederId(prefixed)).toBe(prefixed);
  });

  it.each(["F5", "f1", "F10", " F1", "feeder", "SUB-OTHER-F2"])(
    "returns unknown id %j unchanged",
    (id) => {
      expect(migrateLegacyFeederId(id)).toBe(id);
    },
  );

  it("returns the empty string unchanged", () => {
    expect(migrateLegacyFeederId("")).toBe("");
  });

  it("is idempotent when applied twice", () => {
    for (const id of ["F1", "F2", "F3", "F4", "", "unknown", `${DEFAULT_SUBSTATION_ID}-F3`]) {
      const once = migrateLegacyFeederId(id);
      expect(migrateLegacyFeederId(once)).toBe(once);
    }
  });
});
