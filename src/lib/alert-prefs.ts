/**
 * Which kinds of alert a farmer wants. All are on by default, so a followed
 * feeder notifies about power, faults (live or announced ahead of the turn),
 * make-up windows and schedule changes such as planned cuts. Pure module.
 */

import type { AlertType } from './alerts';

export interface AlertTypePrefs {
  power: boolean;
  fault: boolean;
  makeUp: boolean;
  schedule: boolean;
}

export const DEFAULT_ALERT_PREFS: AlertTypePrefs = {
  power: true,
  fault: true,
  makeUp: true,
  schedule: true,
};

export const ALERT_PREF_KEYS = ['power', 'fault', 'makeUp', 'schedule'] as const;
export type AlertPrefKey = (typeof ALERT_PREF_KEYS)[number];

const KEY_FOR_TYPE: Record<AlertType, AlertPrefKey> = {
  ACTIVE: 'power',
  FAULT: 'fault',
  COMPENSATION: 'makeUp',
  SCHEDULE_CHANGE: 'schedule',
};

/** Is this kind of alert switched on? */
export function alertTypeEnabled(prefs: AlertTypePrefs, type: AlertType): boolean {
  return prefs[KEY_FOR_TYPE[type]];
}

/** Per-field fallback to "on"; never throws, never mutates the input. */
export function sanitizeAlertPrefs(raw: unknown): AlertTypePrefs {
  const out: AlertTypePrefs = { ...DEFAULT_ALERT_PREFS };
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out;
  const obj = raw as Record<string, unknown>;
  for (const key of ALERT_PREF_KEYS) {
    if (typeof obj[key] === 'boolean') out[key] = obj[key] as boolean;
  }
  return out;
}

export function parseAlertPrefs(json: string | null): AlertTypePrefs {
  if (json === null) return { ...DEFAULT_ALERT_PREFS };
  try {
    return sanitizeAlertPrefs(JSON.parse(json) as unknown);
  } catch {
    return { ...DEFAULT_ALERT_PREFS };
  }
}

export function serializeAlertPrefs(prefs: AlertTypePrefs): string {
  return JSON.stringify(sanitizeAlertPrefs(prefs));
}
