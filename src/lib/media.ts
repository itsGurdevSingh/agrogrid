/** Pure media validation for field reports. No React or browser dependencies. */

/** Largest photo accepted (the report form says "JPG or PNG · up to 10 MB"). */
export const MAX_MEDIA_BYTES = 10 * 1024 * 1024;

export type MediaValidation =
  | { ok: true; kind: 'image' }
  | { ok: false; reason: 'too-large' | 'wrong-type' };

/** Size is checked first, so an oversized file of any type is `too-large`. Only photos are accepted. */
export function validateMedia(file: { type: string; size: number }): MediaValidation {
  if (file.size > MAX_MEDIA_BYTES) {
    return { ok: false, reason: 'too-large' };
  }
  const type = file.type.trim().toLowerCase();
  if (type.startsWith('image/') && type.length > 'image/'.length) {
    return { ok: true, kind: 'image' };
  }
  return { ok: false, reason: 'wrong-type' };
}
