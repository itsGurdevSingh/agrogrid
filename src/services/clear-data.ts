import { getReportRepository } from "./report-repository";

/**
 * Removes everything AgroGrid keeps on this device: every `agrogrid.*`
 * localStorage entry and the saved reports (IndexedDB). Never throws. The
 * caller reloads the page afterwards so the in-memory stores restart empty.
 */
export async function clearLocalData(): Promise<void> {
  try {
    if (typeof window !== "undefined") {
      const keys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key !== null && key.startsWith("agrogrid.")) keys.push(key);
      }
      for (const key of keys) window.localStorage.removeItem(key);
    }
  } catch {
    // storage unavailable: nothing to clear
  }
  try {
    await getReportRepository().clear();
  } catch {
    // IndexedDB unavailable: nothing to clear
  }
}
