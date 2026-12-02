// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import type { AlertEvent } from "@/lib/alerts";
import { SEED_SUBSTATIONS } from "@/lib/seed";
import {
  NOTIFICATIONS_STORAGE_KEY,
  clearAlerts,
  getAlerts,
  markAllRead,
  reloadNotificationStore,
} from "../notificationStore";

const [subA, subB] = SEED_SUBSTATIONS;

function alert(id: string, feederId: string): AlertEvent {
  return { id, feederId, type: "FAULT", atMs: 1, read: false };
}

describe("notificationStore substation scoping", () => {
  beforeEach(() => {
    const alerts = [alert("a", subA.feeders[0].id), alert("b", subB.feeders[0].id)];
    window.localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify({ alerts }));
    reloadNotificationStore();
  });

  it("markAllRead marks only the given substation's alerts", () => {
    markAllRead(subA.id);
    expect(getAlerts().map((a) => [a.id, a.read])).toEqual([
      ["a", true],
      ["b", false],
    ]);
  });

  it("clearAlerts removes only the given substation's alerts", () => {
    clearAlerts(subA.id);
    expect(getAlerts().map((a) => a.id)).toEqual(["b"]);
  });
});
