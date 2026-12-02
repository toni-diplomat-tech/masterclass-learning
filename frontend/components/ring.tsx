import type { ReactNode } from "react";
import styles from "./ring.module.scss";

export type RingTone = "neutral" | "primary";

// The ring is drawn in a 100-wide box; its arc's length is an SVG attribute (`pathLength` 100), never inline style.
const RADIUS = 46;

/**
 * `value` of `max` as a ring drawn clockwise from the top on a `surface-3` track, with `children` (a number)
 * in its middle. Only a picture: the ring is `aria-hidden`, so `children` say it in words or digits. Its size
 * is 2.3em of the font size it is given. Tones: `neutral` (`text-muted`) and `primary` (red, hurrying).
 */
export function Ring({ value, max, tone = "neutral", children }: { value: number; max: number; tone?: RingTone; children: ReactNode }) {
  const share = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  return (
    <span className={`${styles.ring} ${styles[tone]}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" className={styles.picture}>
        <circle cx="50" cy="50" r={RADIUS} className={styles.track} />
        {share > 0 && (
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            pathLength={100}
            strokeDasharray={`${share * 100} 100`}
            transform="rotate(-90 50 50)"
            className={styles.value}
          />
        )}
      </svg>
      <span className={styles.content}>{children}</span>
    </span>
  );
}
