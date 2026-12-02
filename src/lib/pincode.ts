/**
 * PIN_Code helpers: normalization, validation, India Post response parsing,
 * and cache (de)serialization. Pure; no I/O, no React, no browser APIs.
 */

const GURMUKHI_ZERO = 0x0a66;
const GURMUKHI_NINE = 0x0a6f;

/** Replaces Gurmukhi numerals (U+0A66-U+0A6F) with ASCII digits; other characters are unchanged. */
export function toAsciiDigits(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0) as number;
    out +=
      code >= GURMUKHI_ZERO && code <= GURMUKHI_NINE
        ? String.fromCharCode(48 + code - GURMUKHI_ZERO)
        : ch;
  }
  return out;
}

/** Converts Gurmukhi numerals to ASCII, then removes every character that is not an ASCII digit. */
export function normalizePinCode(raw: string): string {
  return toAsciiDigits(raw).replace(/[^0-9]/g, '');
}

/** True for exactly six ASCII digits whose first digit is not 0. */
export function validatePinCode(normalized: string): boolean {
  return /^[1-9][0-9]{5}$/.test(normalized);
}

export interface PinLookupResult {
  district: string;
  state: string;
  villages: string[];
}

/** The raw India Post JSON body. */
export type PinApiResponse = unknown;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonBlankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Parses an India Post body. Returns null for error, "no records", and
 * malformed bodies. Reads only Name, District, and State; never throws.
 * District and state come from the first well-formed post office.
 */
export function parsePinLookupResponse(body: PinApiResponse): PinLookupResult | null {
  try {
    if (!Array.isArray(body) || body.length === 0) return null;
    const first: unknown = body[0];
    if (!isRecord(first) || first.Status !== 'Success') return null;
    const offices = first.PostOffice;
    if (!Array.isArray(offices) || offices.length === 0) return null;

    let district: string | null = null;
    let state: string | null = null;
    const seen = new Set<string>();
    const villages: string[] = [];

    for (const office of offices as unknown[]) {
      if (!isRecord(office)) continue;
      const { Name, District, State } = office;
      if (!isNonBlankString(Name) || !isNonBlankString(District) || !isNonBlankString(State)) {
        continue;
      }
      if (district === null) {
        district = District;
        state = State;
      }
      if (!seen.has(Name)) {
        seen.add(Name);
        villages.push(Name);
      }
    }

    if (district === null || state === null || villages.length === 0) return null;
    return { district, state, villages };
  } catch {
    return null;
  }
}

/** Serializes a result for the localStorage cache. */
export function serializePinLookupResult(result: PinLookupResult): string {
  return JSON.stringify({
    district: result.district,
    state: result.state,
    villages: result.villages,
  });
}

/** Parses a cached string. Returns null when it is not valid JSON or not a well-formed result. */
export function parsePinLookupResult(raw: string): PinLookupResult | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value)) return null;
    const { district, state, villages } = value;
    if (!isNonBlankString(district) || !isNonBlankString(state)) return null;
    if (!Array.isArray(villages) || villages.length === 0) return null;
    const unique: string[] = [];
    const seen = new Set<string>();
    for (const v of villages as unknown[]) {
      if (!isNonBlankString(v)) return null;
      if (!seen.has(v)) {
        seen.add(v);
        unique.push(v);
      }
    }
    return { district, state, villages: unique };
  } catch {
    return null;
  }
}
