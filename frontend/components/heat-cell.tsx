import { MISSING } from "@/lib/format";
import { HEAT_STEPS, heatStep } from "@/lib/heat";
import { Icon } from "./icon";
import styles from "./heat-cell.module.scss";

/**
 * An Accuracy in the heatmap: the whole percent, always printed, on its shade of blue (`heatStep()`, from the
 * shown number). `perfect` adds the star; `partOf` ("1 of 10") is a second line for a Participant who could answer
 * fewer Questions than the Session had. `null` is "–" in `text-muted` with no shade, never 0%; `none` says what it
 * means to a screen reader ("Not attended", the default).
 */
export function HeatCell({
  accuracy,
  perfect = false,
  partOf,
  none = "Not attended",
}: {
  accuracy: number | null;
  perfect?: boolean;
  partOf?: { answered: number; total: number } | null;
  none?: string;
}) {
  if (accuracy === null) {
    return (
      <span className={styles.cell}>
        <span aria-hidden="true">{MISSING}</span>
        <span className={styles.hidden}>{none}</span>
      </span>
    );
  }
  const shown = Math.round(accuracy);
  return (
    <span className={styles.cell} data-step={heatStep(shown)}>
      <span className={styles.figure}>
        {shown}%
        {perfect && (
          <span className={styles.star}>
            <Icon name="star" className={styles.starIcon} />
            <span className={styles.hidden}> Perfect score</span>
          </span>
        )}
      </span>
      {partOf && (
        <span className={styles.partOf}>
          {partOf.answered} of {partOf.total}
          <span className={styles.hidden}> Questions, joined during the Session</span>
        </span>
      )}
    </span>
  );
}

/** The heatmap's key: the five shades with their ranges, the Perfect score star, "1 of 10" and "–". */
export function HeatLegend() {
  return (
    <ul className={styles.legend} aria-label="Key">
      {HEAT_STEPS.map(({ step, range }) => (
        <li key={step} className={styles.legendItem}>
          <span className={styles.swatch} data-step={step} aria-hidden="true" />
          {range}
        </li>
      ))}
      <li className={styles.legendItem}>
        <Icon name="star" className={styles.starIcon} />
        Perfect score
      </li>
      <li className={styles.legendItem}>
        <span className={styles.legendMark}>1 of 10</span> joined during the Session
      </li>
      <li className={styles.legendItem}>
        <span className={styles.legendMark}>{MISSING}</span> Not attended
      </li>
    </ul>
  );
}
