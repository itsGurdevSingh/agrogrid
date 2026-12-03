"use client";

import { useMemo } from "react";
import {
  formatCountdown,
  formatDateShort,
  formatDateTime,
  formatDayLabel,
  formatDuration,
  formatTime,
  type Lang,
  type TimeFormat,
} from "@/lib/format-time";
import { WALL_CLOCK_OFFSET_MS } from "@/lib/schedule-engine";
import { usePreferences } from "@/store/preferencesStore";

export interface UseFormatTime {
  timeFormat: TimeFormat;
  lang: Lang;
  /** Time of day for an instant, in the selected format and language. */
  formatTime: (instantMs: number) => string;
  /** "DD/MM/YYYY, <time>" for an instant. */
  formatDateTime: (instantMs: number) => string;
  /** Whole-minute duration, e.g. "2 h 5 min". */
  formatDuration: (totalMin: number) => string;
  /** "Thu, 3 Dec". */
  formatDay: (instantMs: number) => string;
  /** "3 Dec". */
  formatDate: (instantMs: number) => string;
  /** Compact countdown: "4h 18m", "48m". */
  formatCountdown: (totalMin: number) => string;
}

const TZ_OFFSET_MIN = WALL_CLOCK_OFFSET_MS / 60_000;

/**
 * Time formatters bound to the stored preferences and the village time zone
 * offset. The server snapshot of the preferences store holds the defaults
 * (12h, en), so server and first client render match (Requirements 22.2, 22.8).
 */
export function useFormatTime(): UseFormatTime {
  const { timeFormat, language } = usePreferences();
  return useMemo<UseFormatTime>(
    () => ({
      timeFormat,
      lang: language,
      formatTime: (instantMs) => formatTime(instantMs, timeFormat, language, TZ_OFFSET_MIN),
      formatDateTime: (instantMs) =>
        formatDateTime(instantMs, timeFormat, language, TZ_OFFSET_MIN),
      formatDuration: (totalMin) => formatDuration(totalMin, language),
      formatDay: (instantMs) => formatDayLabel(instantMs, language, TZ_OFFSET_MIN),
      formatDate: (instantMs) => formatDateShort(instantMs, language, TZ_OFFSET_MIN),
      formatCountdown: (totalMin) => formatCountdown(totalMin, language),
    }),
    [timeFormat, language],
  );
}
