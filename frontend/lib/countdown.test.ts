import { describe, expect, it } from "vitest";
import { countdownState, hurrySecondsFor } from "./countdown";

const DEADLINE = Date.parse("2026-01-15T09:00:20Z");
const before = (ms: number) => DEADLINE - ms;

describe("countdownState", () => {
  it("rounds the time left up to whole seconds", () => {
    expect(countdownState(DEADLINE, before(12_001), 5)).toEqual({ phase: "running", seconds: 13 });
    expect(countdownState(DEADLINE, before(12_000), 5)).toEqual({ phase: "running", seconds: 12 });
    expect(countdownState(DEADLINE, before(1), 5)).toEqual({ phase: "hurry", seconds: 1 });
  });

  it("hurries once the seconds shown reach the hurry seconds", () => {
    expect(countdownState(DEADLINE, before(5_001), 5)).toEqual({ phase: "running", seconds: 6 });
    expect(countdownState(DEADLINE, before(5_000), 5)).toEqual({ phase: "hurry", seconds: 5 });
  });

  it("is time up at the deadline", () => {
    expect(countdownState(DEADLINE, DEADLINE, 5)).toEqual({ phase: "timeUp", seconds: 0 });
  });

  it("is time up, never negative, once the deadline has passed", () => {
    expect(countdownState(DEADLINE, DEADLINE + 4_500, 5)).toEqual({ phase: "timeUp", seconds: 0 });
  });

  it("counts on the server's clock when given a skew-corrected now", () => {
    // The phone runs 3 s fast: its own clock already reads the deadline, the server's still has 3 s.
    const phoneNow = DEADLINE;
    const offset = -3_000;
    expect(countdownState(DEADLINE, phoneNow, 5).phase).toBe("timeUp");
    expect(countdownState(DEADLINE, phoneNow + offset, 5)).toEqual({ phase: "hurry", seconds: 3 });
  });
});

describe("hurrySecondsFor", () => {
  const start = Date.parse("2026-01-15T09:00:00Z");

  it("is a third of a 10 s Question, so it hurries from 3", () => {
    const hurry = hurrySecondsFor(start, start + 10_000);
    expect(hurry).toBeCloseTo(3.33, 2);
    expect(countdownState(start + 10_000, start + 6_000, hurry).phase).toBe("running");
    expect(countdownState(start + 10_000, start + 7_000, hurry)).toEqual({ phase: "hurry", seconds: 3 });
  });

  it("is 5 s for a 15 s Question", () => {
    expect(hurrySecondsFor(start, start + 15_000)).toBe(5);
  });

  it("is capped at 5 s for a 20 s Question", () => {
    expect(hurrySecondsFor(start, start + 20_000)).toBe(5);
  });
});
