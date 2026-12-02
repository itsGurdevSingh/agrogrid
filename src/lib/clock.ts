/**
 * Pure clock, countdown, and time-formatting helpers.
 * No Date.now(), no randomness, no I/O, no React or browser dependencies.
 */

import type { DemoClock } from './types';

export type ClockLanguage = 'en' | 'pa';

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

const GURMUKHI_DIGITS = ['੦', '੧', '੨', '੩', '੪', '੫', '੬', '੭', '੮', '੯'] as const;

/**
 * Derives the simulated "now" (epoch ms).
 * - device mode: returns the real time unchanged.
 * - fixed mode: fixedAtMs plus the real time elapsed since epochMs,
 *   scaled by speedMultiplier. Real time running backwards is clamped to 0
 *   elapsed, and a non-finite or non-positive multiplier is treated as 1.
 */
export function computeNow(clock: DemoClock, realNowMs: number): number {
  if (clock.mode === 'device') return realNowMs;
  const speed =
    Number.isFinite(clock.speedMultiplier) && clock.speedMultiplier > 0
      ? clock.speedMultiplier
      : 1;
  const elapsedReal = Math.max(0, realNowMs - clock.epochMs);
  return clock.fixedAtMs + elapsedReal * speed;
}

export interface RemainingTime {
  hours: number;
  minutes: number;
}

/**
 * Time left until endMs as whole hours and minutes (minutes 0-59).
 * Both fields are non-negative: past end times give 0h 0m. Partial minutes
 * are rounded up so a countdown never shows 0:00 before the end is reached,
 * and the result never increases as nowMs advances.
 */
export function remainingTime(nowMs: number, endMs: number): RemainingTime {
  const diff = endMs - nowMs;
  if (!(diff > 0)) return { hours: 0, minutes: 0 };
  const totalMinutes = Math.ceil(diff / MS_PER_MINUTE);
  return { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 };
}

/** Replaces ASCII digits with Gurmukhi digits. */
export function toPunjabiNumerals(text: string): string {
  return text.replace(/[0-9]/g, (d) => GURMUKHI_DIGITS[Number(d)]);
}

/** Applies the numeral system for the language: Gurmukhi for 'pa', Western for 'en'. */
export function localizeNumerals(text: string, lang: ClockLanguage): string {
  return lang === 'pa' ? toPunjabiNumerals(text) : text;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Formats an epoch-ms timestamp as 24-hour HH:MM.
 * TIME-ZONE CONVENTION: shared with schedule-engine.ts and compensation.ts (see
 * the header of schedule-engine.ts). Wall clock = epochMs + tzOffsetMinutes * 60_000,
 * where callers pass `WALL_CLOCK_OFFSET_MS / 60_000` (default 0, same as the
 * engine's current offset). Pure: the device offset is never read here.
 * Numerals follow the language: Gurmukhi for 'pa', Western for 'en'.
 */
export function formatTimeHHMM(
  ms: number,
  lang: ClockLanguage,
  tzOffsetMinutes = 0,
): string {
  const local = ms + tzOffsetMinutes * MS_PER_MINUTE;
  const msOfDay = ((local % MS_PER_DAY) + MS_PER_DAY) % MS_PER_DAY;
  const hours = Math.floor(msOfDay / MS_PER_HOUR);
  const minutes = Math.floor((msOfDay % MS_PER_HOUR) / MS_PER_MINUTE);
  return localizeNumerals(`${pad2(hours)}:${pad2(minutes)}`, lang);
}

/** Formats a remaining duration as HH:MM (hours may exceed 99 only in theory), per language numerals. */
export function formatRemaining(remaining: RemainingTime, lang: ClockLanguage): string {
  return localizeNumerals(`${pad2(remaining.hours)}:${pad2(remaining.minutes)}`, lang);
}
