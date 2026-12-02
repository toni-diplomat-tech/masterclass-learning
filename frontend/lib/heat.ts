// Runtime-neutral, so the browser and server share it: the five shades of the Accuracy heatmap.

/** A shade of the Accuracy heatmap, from 1 (least Accuracy) to 5 (most). */
export type HeatStep = 1 | 2 | 3 | 4 | 5;

// Where each step from 2 up starts: equal 20-point steps. Change only these if real Accuracy bunches up.
const STEP_STARTS = [20, 40, 60, 80] as const;

/**
 * The shade for an Accuracy, from the shown percentage: it is rounded to a whole percent first, so the number in a
 * cell and its shade never disagree (19.5% shows as 20% and takes step 2). 0–19% is 1, 20–39% 2, 40–59% 3,
 * 60–79% 4 and 80–100% 5.
 */
export function heatStep(percent: number): HeatStep {
  const shown = Math.round(percent);
  return (1 + STEP_STARTS.filter((start) => shown >= start).length) as HeatStep;
}

/** Each step with the range it covers ("0–19%"), for the legend. */
export const HEAT_STEPS: { step: HeatStep; range: string }[] = [0, ...STEP_STARTS].map((start, index) => ({
  step: (index + 1) as HeatStep,
  range: `${start}–${(STEP_STARTS[index] ?? 101) - 1}%`,
}));
