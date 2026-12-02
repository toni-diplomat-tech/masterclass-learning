import { describe, expect, it } from "vitest";
import { HEAT_STEPS, heatStep } from "./heat";

describe("the shade of an Accuracy", () => {
  it.each([
    [0, 1],
    [19, 1],
    [20, 2],
    [39, 2],
    [40, 3],
    [59, 3],
    [60, 4],
    [79, 4],
    [80, 5],
    [100, 5],
  ])("puts %i%% in step %i", (percent, step) => {
    expect(heatStep(percent)).toBe(step);
  });

  it("takes the step from the rounded percentage, as the cell shows it", () => {
    expect([heatStep(19.4), heatStep(19.5), heatStep(79.5), heatStep(59.49)]).toEqual([1, 2, 5, 3]);
  });

  it("names the range of each step for the legend", () => {
    expect(HEAT_STEPS.map(({ step, range }) => `${step}: ${range}`)).toEqual([
      "1: 0–19%",
      "2: 20–39%",
      "3: 40–59%",
      "4: 60–79%",
      "5: 80–100%",
    ]);
  });
});
