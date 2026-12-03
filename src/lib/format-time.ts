/**
 * Shared time formatting (Requirement 22). Pure: no host clock, no host time
 * zone, no React or browser dependencies.
 *
 * TIME-ZONE CONVENTION: same as schedule-engine.ts. The village wall clock is
 * epochMs + tzOffsetMin * 60_000, read with UTC arithmetic. Callers pass
 * `WALL_CLOCK_OFFSET_MS / 60_000` (currently 0).
 */

import { localizeNumerals } from './clock';
import { t } from './translate';

export type TimeFormat = '12h' | '24h';
export type Lang = 'en' | 'pa';

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_DAY = 1_440;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Splits a village-local instant into whole days since 1970-01-01 and minute of day. */
function wallClockParts(instantMs: number, tzOffsetMin: number): { days: number; minuteOfDay: number } {
  const localMin = Math.floor(instantMs / MS_PER_MINUTE) + tzOffsetMin;
  const days = Math.floor(localMin / MINUTES_PER_DAY);
  return { days, minuteOfDay: localMin - days * MINUTES_PER_DAY };
}

function formatMinuteOfDay(minuteOfDay: number, format: TimeFormat, lang: Lang): string {
  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  if (format === '24h') {
    return localizeNumerals(`${pad2(hour)}:${pad2(minute)}`, lang);
  }
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const marker = t(hour < 12 ? 'time.am' : 'time.pm', lang);
  return `${localizeNumerals(`${hour12}:${pad2(minute)}`, lang)} ${marker}`;
}

/** Civil date (proleptic Gregorian) from days since 1970-01-01. */
function civilFromDays(days: number): { year: number; month: number; day: number } {
  const z = days + 719_468;
  const era = Math.floor(z / 146_097);
  const doe = z - era * 146_097;
  const yoe = Math.floor((doe - Math.floor(doe / 1_460) + Math.floor(doe / 36_524) - Math.floor(doe / 146_096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return { year, month, day };
}

/**
 * Time of day only. 24h: "HH:MM". 12h: "h:MM AM|PM" (hour not zero-padded) with hour 0 as 12 AM and
 * hour 12 as 12 PM. Punjabi uses Gurmukhi numerals and the Translation_Layer
 * markers. A non-finite instant returns "--:--" (localized digits unaffected).
 */
export function formatTime(instantMs: number, format: TimeFormat, lang: Lang, tzOffsetMin: number): string {
  if (!Number.isFinite(instantMs)) return '--:--';
  const { minuteOfDay } = wallClockParts(instantMs, tzOffsetMin);
  return formatMinuteOfDay(minuteOfDay, format, lang);
}

/** Date and time of day: "DD/MM/YYYY, <formatTime>". */
export function formatDateTime(instantMs: number, format: TimeFormat, lang: Lang, tzOffsetMin: number): string {
  if (!Number.isFinite(instantMs)) return '--/--/----, --:--';
  const { days, minuteOfDay } = wallClockParts(instantMs, tzOffsetMin);
  const { year, month, day } = civilFromDays(days);
  const date = localizeNumerals(`${pad2(day)}/${pad2(month)}/${String(year).padStart(4, '0')}`, lang);
  return `${date}, ${formatMinuteOfDay(minuteOfDay, format, lang)}`;
}

/**
 * Whole-minute duration as "2 h 5 min" (en) or the Punjabi equivalent with
 * Gurmukhi numerals. Zero hours are omitted unless the total is under a minute
 * ("0 min"). Negative or non-finite input is treated as 0.
 */
export function formatDuration(totalMin: number, lang: Lang): string {
  const total = Number.isFinite(totalMin) && totalMin > 0 ? Math.floor(totalMin) : 0;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${localizeNumerals(String(hours), lang)} ${t('plain.hours', lang)}`);
  if (minutes > 0 || hours === 0) parts.push(`${localizeNumerals(String(minutes), lang)} ${t('plain.minutes', lang)}`);
  return parts.join(' ');
}

/** Day and month of the village-local date, with the weekday index (0 = Sunday). */
function dateParts(instantMs: number, tzOffsetMin: number): { weekday: number; day: number; month: number } {
  const { days } = wallClockParts(instantMs, tzOffsetMin);
  const { month, day } = civilFromDays(days);
  // 1970-01-01 was a Thursday (4).
  const weekday = (((days + 4) % 7) + 7) % 7;
  return { weekday, day, month };
}

/** "Thu, 3 Dec" (en) or the Punjabi equivalent with Gurmukhi numerals. */
export function formatDayLabel(instantMs: number, lang: Lang, tzOffsetMin: number): string {
  if (!Number.isFinite(instantMs)) return '--';
  const { weekday, day, month } = dateParts(instantMs, tzOffsetMin);
  const wd = t(`day.${weekday}` as 'day.0', lang);
  const mo = t(`month.${month - 1}` as 'month.0', lang);
  return `${wd}, ${localizeNumerals(String(day), lang)} ${mo}`;
}

/** "3 Dec" (en) or the Punjabi equivalent. */
export function formatDateShort(instantMs: number, lang: Lang, tzOffsetMin: number): string {
  if (!Number.isFinite(instantMs)) return '--';
  const { day, month } = dateParts(instantMs, tzOffsetMin);
  return `${localizeNumerals(String(day), lang)} ${t(`month.${month - 1}` as 'month.0', lang)}`;
}

/**
 * Compact countdown as "4h 18m", "1h" or "48m" (Punjabi uses ਘੰ / ਮਿੰ and
 * Gurmukhi numerals). Negative or non-finite input is treated as 0.
 */
export function formatCountdown(totalMin: number, lang: Lang): string {
  const total = Number.isFinite(totalMin) && totalMin > 0 ? Math.floor(totalMin) : 0;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const h = t('unit.h', lang);
  const m = t('unit.m', lang);
  if (hours === 0) return `${localizeNumerals(String(minutes), lang)}${m}`;
  if (minutes === 0) return `${localizeNumerals(String(hours), lang)}${h}`;
  return `${localizeNumerals(String(hours), lang)}${h} ${localizeNumerals(String(minutes), lang)}${m}`;
}
