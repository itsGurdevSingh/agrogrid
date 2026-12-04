import { useSyncExternalStore } from "react";
import { createPersistedStore } from "./persistedStore";

/** Staff screen preferences on this computer. */
export interface StaffPrefs {
  clock: "12h" | "24h";
  /** How wide one hour is on the schedule grid: 1 fits the day on screen, 2 and 4 scroll. */
  zoom: 1 | 2 | 4;
}

const DEFAULT: StaffPrefs = { clock: "24h", zoom: 1 };

const store = createPersistedStore<StaffPrefs>({
  key: "agrogrid.staff.prefs.v1",
  initial: DEFAULT,
  parse: (raw) => {
    if (raw === null) return DEFAULT;
    try {
      const v = JSON.parse(raw) as Partial<StaffPrefs> | null;
      return {
        clock: v?.clock === "12h" ? "12h" : "24h",
        zoom: v?.zoom === 2 || v?.zoom === 4 ? v.zoom : 1,
      };
    } catch {
      return DEFAULT;
    }
  },
  serialize: (v) => JSON.stringify(v),
});

export const setStaffPrefs = (patch: Partial<StaffPrefs>): void => store.set({ ...store.getSnapshot(), ...patch });
export const useStaffPrefs = (): StaffPrefs => useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
