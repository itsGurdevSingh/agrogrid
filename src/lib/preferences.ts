/**
 * Farmer preferences: pure sanitize / serialize / parse helpers.
 * No React, browser, or I/O dependencies.
 */

export type TimeFormat = "12h" | "24h";
export type PreferenceLanguage = "en" | "pa";
export type Theme = "night" | "day";

export interface Preferences {
  timeFormat: TimeFormat;
  language: PreferenceLanguage;
  theme: Theme;
}

export const DEFAULT_PREFERENCES: Preferences = {
  timeFormat: "12h",
  language: "en",
  theme: "night",
};

function pick<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

/** Per-field fallback to defaults; never throws, never mutates input. */
export function sanitizePreferences(raw: unknown): Preferences {
  let obj: Record<string, unknown> = {};
  try {
    if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
      obj = raw as Record<string, unknown>;
    }
    return {
      timeFormat: pick(obj.timeFormat, ["12h", "24h"], DEFAULT_PREFERENCES.timeFormat),
      language: pick(obj.language, ["en", "pa"], DEFAULT_PREFERENCES.language),
      theme: pick(obj.theme, ["night", "day"], DEFAULT_PREFERENCES.theme),
    };
  } catch {
    // Throwing getters (e.g. Proxy) must not escape.
    return { ...DEFAULT_PREFERENCES };
  }
}

export function serializePreferences(p: Preferences): string {
  const s = sanitizePreferences(p);
  return JSON.stringify({
    timeFormat: s.timeFormat,
    language: s.language,
    theme: s.theme,
  });
}

/** Parses stored JSON; missing or malformed input yields defaults. */
export function parsePreferences(json: string | null): Preferences {
  if (json === null) return { ...DEFAULT_PREFERENCES };
  try {
    return sanitizePreferences(JSON.parse(json) as unknown);
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}
