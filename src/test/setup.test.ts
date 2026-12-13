import { describe, expect, it } from "vitest";

describe("Test environment", () => {
  it("supports browser storage", () => {
    localStorage.setItem("test", "pomodoro");

    expect(localStorage.getItem("test")).toBe("pomodoro");
  });

  it("clears storage between tests", () => {
    expect(localStorage.getItem("test")).toBeNull();
  });
});
