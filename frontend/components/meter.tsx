import styles from "./meter.module.scss";

/**
 * A Meter's tone: `neutral` (`text-muted`, the default: progress, Accuracy), `correct` (green), `wrong`
 * (grey with an outline, as an Incorrect cell), `timeout` (hollow with a dashed outline, as a Timed out cell).
 */
export type MeterTone = "neutral" | "correct" | "wrong" | "timeout";

// The bar is drawn in a 100-wide box stretched to the element's width, so the value is an SVG attribute
// (no inline style) and the outline keeps 1px with `vector-effect`.
const WIDTH = 100;
const HEIGHT = 8;

/**
 * `value` of `max` as a thin bar on a `surface-3` track. Only a picture: it is `aria-hidden`, so put the
 * number beside it as text ("18 of 26", "69%"). A `max` of 0 draws an empty track.
 */
export function Meter({ value, max, tone = "neutral", className }: { value: number; max: number; tone?: MeterTone; className?: string }) {
  const share = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      className={[styles.meter, styles[tone], className].filter(Boolean).join(" ")}
    >
      <rect width={WIDTH} height={HEIGHT} className={styles.track} />
      {share > 0 && <rect width={share * WIDTH} height={HEIGHT} className={styles.value} />}
    </svg>
  );
}
