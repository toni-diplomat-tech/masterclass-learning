import { describe, expect, it } from "vitest";
import { CUT_STEP, fitStep, LAST_STEP } from "./fit";

/** Which steps fit: a text that fits from step `first` on (smaller steps fit too). */
const fitsFrom = (first: number) => (step: number) => step >= first;

describe("the fit step of a Question and its options", () => {
  it("is the normal size when that fits", () => {
    expect(fitStep(fitsFrom(0))).toBe(0);
  });

  it("is the largest of the five sizes that fits", () => {
    expect(fitStep(fitsFrom(1))).toBe(1);
    expect(fitStep(fitsFrom(3))).toBe(3);
    expect(fitStep(fitsFrom(4))).toBe(4);
  });

  it("cuts the text to 3 lines when not even the smallest size fits", () => {
    expect(CUT_STEP).toBe(5);
    expect(fitStep(fitsFrom(CUT_STEP))).toBe(CUT_STEP);
  });

  it("cuts to fewer lines only when 3 lines do not fit either, down to the last step", () => {
    expect(fitStep(fitsFrom(CUT_STEP + 1))).toBe(CUT_STEP + 1);
    expect(LAST_STEP).toBe(CUT_STEP + 2);
    expect(fitStep(() => false)).toBe(LAST_STEP);
  });

  it("tries the steps from the normal size down and stops at the first that fits", () => {
    const tried: number[] = [];
    const step = fitStep((candidate) => {
      tried.push(candidate);
      return candidate === 2;
    });
    expect(step).toBe(2);
    expect(tried).toEqual([0, 1, 2]);
  });

  it("takes the largest step that fits even when a smaller one would not (text that rewraps)", () => {
    expect(fitStep((step) => step === 1)).toBe(1);
  });
});
