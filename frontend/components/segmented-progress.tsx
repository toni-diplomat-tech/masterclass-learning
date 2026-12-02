import styles from "./segmented-progress.module.scss";

/**
 * Progress through `max` steps as a thin bar of one segment per step, `primary` up to and including step
 * `value` and `surface-3` after; a `progressbar` read out as `label`.
 */
export function SegmentedProgress({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={max}
      aria-valuenow={value}
      className={styles.progress}
    >
      {Array.from({ length: max }, (_, index) => (
        <span key={index} data-done={index < value} className={styles.segment} />
      ))}
    </div>
  );
}
