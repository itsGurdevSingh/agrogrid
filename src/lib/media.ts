/** Pure media validation for field reports. No React or browser dependencies. */

export const MAX_MEDIA_BYTES = 25 * 1024 * 1024;

export type MediaValidation =
  | { ok: true; kind: 'image' | 'video' }
  | { ok: false; reason: 'too-large' | 'wrong-type' };

/** Size is checked first, so an oversized file of any type is `too-large`. */
export function validateMedia(file: { type: string; size: number }): MediaValidation {
  if (file.size > MAX_MEDIA_BYTES) {
    return { ok: false, reason: 'too-large' };
  }
  const type = file.type.trim().toLowerCase();
  if (type.startsWith('image/') && type.length > 'image/'.length) {
    return { ok: true, kind: 'image' };
  }
  if (type.startsWith('video/') && type.length > 'video/'.length) {
    return { ok: true, kind: 'video' };
  }
  return { ok: false, reason: 'wrong-type' };
}
