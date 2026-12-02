// How large the Question and its options are on the Projector screen: they shrink together, in steps, to
// the largest that fits the stage. The step is carried by `data-fit` on the Question's box (no inline
// style); projector-screen.module.scss turns it into `--fit`, the scale `u($n, $fit: true)` applies, and the
// `cut-to-fit` mixin cuts the text from the cut step on.

/** The text scales of steps 0 to 4: the normal size, then smaller and smaller. */
export const FIT_SCALES = [1, 0.88, 0.77, 0.67, 0.58] as const;

/** The first cut step: still the smallest size, and the Question and each option cut to 3 lines with "…". */
export const CUT_STEP = FIT_SCALES.length;

/**
 * How many lines the Question and each option keep at each cut step, from `CUT_STEP` on: 3, then 2 and 1 only
 * in a window too small for 3 lines of 12px text (the phones always have the full text).
 */
export const CUT_LINES = [3, 2, 1] as const;

/** The last step, used when nothing fits: one line each. */
export const LAST_STEP = CUT_STEP + CUT_LINES.length - 1;

/**
 * The fit step: the first (largest) step at which the text fits, as `fits(step)` says, trying them from the
 * normal size down; the last step when none does. `fits` is only asked until one fits.
 */
export function fitStep(fits: (step: number) => boolean): number {
  for (let step = 0; step < LAST_STEP; step++) {
    if (fits(step)) return step;
  }
  return LAST_STEP;
}
