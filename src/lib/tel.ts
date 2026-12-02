/**
 * Pure helper for the Call Lineman link. No React or browser dependencies.
 * Requirement: 9.6
 */

/**
 * Builds a `tel:` href from a phone number. Keeps digits and a single leading
 * `+`; drops spaces, dashes, parentheses and any other characters.
 */
export function buildTelHref(phone: string): string {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/[^0-9]/g, '');
  return `tel:${trimmed.startsWith('+') ? '+' : ''}${digits}`;
}
