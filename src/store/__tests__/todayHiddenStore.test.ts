// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  TODAY_HIDDEN_STORAGE_KEY,
  getTodayHidden,
  reloadTodayHiddenStore,
  setFeederShownOnToday,
} from "../todayHiddenStore";

describe("todayHiddenStore", () => {
  beforeEach(() => {
    window.localStorage.clear();
    reloadTodayHiddenStore();
  });

  it("shows every feeder by default", () => {
    expect(getTodayHidden()).toEqual([]);
  });

  it("hides and shows a feeder without duplicates", () => {
    setFeederShownOnToday("F1", false);
    setFeederShownOnToday("F1", false);
    setFeederShownOnToday("F2", false);
    expect([...getTodayHidden()]).toEqual(["F1", "F2"]);
    setFeederShownOnToday("F1", true);
    expect([...getTodayHidden()]).toEqual(["F2"]);
    setFeederShownOnToday("F2", true);
    expect(getTodayHidden()).toEqual([]);
  });

  it("persists the choice and survives bad stored data", () => {
    setFeederShownOnToday("F1", false);
    expect(window.localStorage.getItem(TODAY_HIDDEN_STORAGE_KEY)).toBe('["F1"]');
    window.localStorage.setItem(TODAY_HIDDEN_STORAGE_KEY, "{oops");
    reloadTodayHiddenStore();
    expect(getTodayHidden()).toEqual([]);
  });
});
