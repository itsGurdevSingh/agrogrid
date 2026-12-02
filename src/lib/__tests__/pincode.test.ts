import { describe, expect, it } from "vitest";
import {
  normalizePinCode,
  parsePinLookupResponse,
  parsePinLookupResult,
  serializePinLookupResult,
  toAsciiDigits,
  validatePinCode,
  type PinLookupResult,
} from "../pincode";

/**
 * Unit tests for PIN_Code normalization, validation, and parsing.
 * Validates: Requirements 52.1, 52.6
 */

describe("toAsciiDigits / normalizePinCode", () => {
  it("converts Gurmukhi numerals to ASCII", () => {
    expect(toAsciiDigits("੧੪੧੦੦੧")).toBe("141001");
    expect(toAsciiDigits("੦੧੨੩੪੫੬੭੮੯")).toBe("0123456789");
  });

  it("strips spaces and other non-digits", () => {
    expect(normalizePinCode(" 141 001 ")).toBe("141001");
    expect(normalizePinCode("14-10 01")).toBe("141001");
  });

  it("handles mixed Gurmukhi and ASCII digits", () => {
    expect(normalizePinCode("੧੪1 ੦੦1")).toBe("141001");
  });
});

describe("validatePinCode", () => {
  it("accepts six digits with a non-zero first digit", () => {
    expect(validatePinCode("141001")).toBe(true);
    expect(validatePinCode(normalizePinCode("੧੪੧ ੦੦੧"))).toBe(true);
  });

  it("rejects a leading zero", () => {
    expect(validatePinCode("041001")).toBe(false);
  });

  it("rejects wrong lengths", () => {
    expect(validatePinCode("")).toBe(false);
    expect(validatePinCode("14100")).toBe(false);
    expect(validatePinCode("1410011")).toBe(false);
  });

  it("rejects non-ASCII-digit input that was not normalized", () => {
    expect(validatePinCode("14100a")).toBe(false);
    expect(validatePinCode("੧੪੧੦੦੧")).toBe(false);
  });
});

describe("parsePinLookupResponse", () => {
  const success = [
    {
      Message: "Number of pincode(s) found:3",
      Status: "Success",
      PostOffice: [
        { Name: "Alpha", District: "Ludhiana", State: "Punjab", Block: "X", Pincode: "141001" },
        { Name: "Beta", District: "Ludhiana", State: "Punjab" },
        { Name: "Alpha", District: "Ludhiana", State: "Punjab" },
      ],
    },
  ];

  it("parses a success body and de-duplicates names", () => {
    expect(parsePinLookupResponse(success)).toEqual({
      district: "Ludhiana",
      state: "Punjab",
      villages: ["Alpha", "Beta"],
    });
  });

  it("returns null for an error status", () => {
    expect(
      parsePinLookupResponse([{ Message: "Invalid", Status: "Error", PostOffice: null }]),
    ).toBeNull();
  });

  it("returns null for a 'no records' body", () => {
    expect(
      parsePinLookupResponse([
        { Message: "No records found", Status: "404", PostOffice: null },
      ]),
    ).toBeNull();
    expect(
      parsePinLookupResponse([{ Status: "Success", PostOffice: [] }]),
    ).toBeNull();
  });

  it("returns null for malformed bodies without throwing", () => {
    const bad: unknown[] = [
      null,
      undefined,
      42,
      "text",
      {},
      [],
      [null],
      [{ Status: "Success" }],
      [{ Status: "Success", PostOffice: "x" }],
      [{ Status: "Success", PostOffice: [null, 1, { Name: "", District: "D", State: "S" }] }],
      [{ Status: "Success", PostOffice: [{ Name: "A", District: "D" }] }],
    ];
    for (const body of bad) {
      expect(() => parsePinLookupResponse(body)).not.toThrow();
      expect(parsePinLookupResponse(body)).toBeNull();
    }
  });

  it("skips malformed offices but keeps well-formed ones", () => {
    const body = [
      {
        Status: "Success",
        PostOffice: [{ Name: "Bad" }, { Name: "Good", District: "D", State: "S" }],
      },
    ];
    expect(parsePinLookupResponse(body)).toEqual({
      district: "D",
      state: "S",
      villages: ["Good"],
    });
  });
});

describe("serializePinLookupResult / parsePinLookupResult", () => {
  const fixed: PinLookupResult = {
    district: "Ludhiana",
    state: "Punjab",
    villages: ["Alpha", "Beta"],
  };

  it("serializes a fixed example to a known string", () => {
    expect(serializePinLookupResult(fixed)).toBe(
      '{"district":"Ludhiana","state":"Punjab","villages":["Alpha","Beta"]}',
    );
  });

  it("round-trips a fixed example", () => {
    expect(parsePinLookupResult(serializePinLookupResult(fixed))).toEqual(fixed);
  });

  it("returns null for invalid or malformed cache strings", () => {
    expect(parsePinLookupResult("not json")).toBeNull();
    expect(parsePinLookupResult("[]")).toBeNull();
    expect(parsePinLookupResult('{"district":"D","state":"S","villages":[]}')).toBeNull();
    expect(parsePinLookupResult('{"district":"D","state":"S","villages":[1]}')).toBeNull();
    expect(parsePinLookupResult('{"district":"","state":"S","villages":["a"]}')).toBeNull();
  });
});
