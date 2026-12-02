import { describe, expect, it } from "vitest";
import {
  distanceKm,
  matchingSubstations,
  rankSubstations,
} from "../substation-rank";
import type { Coord, DemoSubstation } from "../types";

function makeSub(
  id: string,
  coord: Coord,
  pinCodes: string[],
  villageIds: string[],
): DemoSubstation {
  return {
    id,
    name: { en: id, pa: id },
    district: { en: "D", pa: "D" },
    coord,
    pinCodes,
    villages: villageIds.map((vid) => ({
      id: vid,
      name: { en: vid, pa: vid },
      coord,
      pinCode: pinCodes[0],
    })),
    feeders: [],
  } as unknown as DemoSubstation;
}

// Coords are [lng, lat]; longitude increases with distance from the origin.
const NEAR = makeSub("SUB-NEAR", [75.1, 30.0], ["141001"], ["SUB-NEAR-V1", "SUB-NEAR-V2"]);
const MID = makeSub("SUB-MID", [75.5, 30.0], ["141002", "141003"], ["SUB-MID-V1", "SUB-MID-V2"]);
const FAR = makeSub("SUB-FAR", [76.5, 30.0], ["141003"], ["SUB-FAR-V1", "SUB-FAR-V2"]);
const ORIGIN: Coord = [75.0, 30.0];

describe("distanceKm", () => {
  it("is zero for identical points", () => {
    expect(distanceKm([75.85, 30.9], [75.85, 30.9])).toBe(0);
  });

  it("is symmetric", () => {
    const a: Coord = [75.85, 30.9];
    const b: Coord = [74.87, 31.63];
    expect(distanceKm(a, b)).toBeCloseTo(distanceKm(b, a), 9);
  });

  it("matches a known distance (1 degree latitude is about 111.2 km)", () => {
    expect(distanceKm([75, 30], [75, 31])).toBeCloseTo(111.2, 0);
  });
});

describe("rankSubstations", () => {
  it("orders nearest first and attaches distances", () => {
    const ranked = rankSubstations([FAR, NEAR, MID], ORIGIN);
    expect(ranked.map((r) => r.substation.id)).toEqual([
      "SUB-NEAR",
      "SUB-MID",
      "SUB-FAR",
    ]);
    const d = ranked.map((r) => r.distanceKm as number);
    expect(d[0]).toBeLessThanOrEqual(d[1]);
    expect(d[1]).toBeLessThanOrEqual(d[2]);
  });

  it("keeps input (Seed_Data) order with no distances when no position is given", () => {
    const ranked = rankSubstations([FAR, NEAR, MID], null);
    expect(ranked.map((r) => r.substation.id)).toEqual([
      "SUB-FAR",
      "SUB-NEAR",
      "SUB-MID",
    ]);
    expect(ranked.every((r) => r.distanceKm === undefined)).toBe(true);
  });

  it("reports zero distance when the reference is at a substation", () => {
    const ranked = rankSubstations([FAR, MID], MID.coord);
    expect(ranked[0].substation.id).toBe("SUB-MID");
    expect(ranked[0].distanceKm).toBe(0);
  });

  it("keeps input order for equal distances", () => {
    const twin = makeSub("SUB-TWIN", NEAR.coord, ["141009"], ["SUB-TWIN-V1", "SUB-TWIN-V2"]);
    const ranked = rankSubstations([twin, NEAR], ORIGIN);
    expect(ranked.map((r) => r.substation.id)).toEqual(["SUB-TWIN", "SUB-NEAR"]);
  });

  it("returns an empty list for empty input", () => {
    expect(rankSubstations([], ORIGIN)).toEqual([]);
  });
});

describe("matchingSubstations", () => {
  const all = [NEAR, MID, FAR];

  it("matches by village id", () => {
    expect(matchingSubstations(all, { villageId: "SUB-MID-V2" })).toEqual([MID]);
  });

  it("matches by PIN_Code", () => {
    expect(matchingSubstations(all, { pinCode: "141001" })).toEqual([NEAR]);
  });

  it("returns every substation sharing a PIN_Code, in input order", () => {
    expect(matchingSubstations(all, { pinCode: "141003" })).toEqual([MID, FAR]);
  });

  it("prefers the village match over the PIN_Code", () => {
    expect(
      matchingSubstations(all, { villageId: "SUB-NEAR-V1", pinCode: "141003" }),
    ).toEqual([NEAR]);
  });

  it("falls back to PIN_Code when the village is unknown", () => {
    expect(
      matchingSubstations(all, { villageId: "nope", pinCode: "141001" }),
    ).toEqual([NEAR]);
  });

  it("returns an empty list when nothing matches or no criteria are given", () => {
    expect(matchingSubstations(all, { pinCode: "999999" })).toEqual([]);
    expect(matchingSubstations(all, { villageId: "nope" })).toEqual([]);
    expect(matchingSubstations(all, {})).toEqual([]);
  });
});
