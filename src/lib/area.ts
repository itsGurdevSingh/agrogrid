import { validatePinCode } from './pincode';
import type { AreaSelection } from './types';

/**
 * Validates an unknown value as an AreaSelection. Pure; never throws.
 * Unknown or missing substationId => null. Known substationId with an invalid
 * pinCode or villageRef keeps the substation and sets only that field to null.
 */
export function sanitizeAreaSelection(
  raw: unknown,
  knownSubstationIds: string[],
): AreaSelection | null {
  try {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
    const obj = raw as Record<string, unknown>;
    const substationId = obj.substationId;
    if (typeof substationId !== 'string' || !knownSubstationIds.includes(substationId)) {
      return null;
    }
    const pin = obj.pinCode;
    const pinCode = typeof pin === 'string' && validatePinCode(pin) ? pin : null;
    const ref = obj.villageRef;
    const villageRef = typeof ref === 'string' && ref.trim().length > 0 ? ref : null;
    return { substationId, pinCode, villageRef };
  } catch {
    return null;
  }
}

export function serializeAreaSelection(a: AreaSelection): string {
  return JSON.stringify({
    substationId: a.substationId,
    pinCode: a.pinCode,
    villageRef: a.villageRef,
  });
}

/** Parses and sanitizes a stored value. Null, empty or malformed input => null. */
export function parseAreaSelection(
  json: string | null,
  knownSubstationIds: string[],
): AreaSelection | null {
  if (json === null || typeof json !== 'string') return null;
  try {
    return sanitizeAreaSelection(JSON.parse(json), knownSubstationIds);
  } catch {
    return null;
  }
}
