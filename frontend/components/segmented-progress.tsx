import styles from "./segmented-progress.module.scss";

/**
 * Progress through `max` steps as a thin bar of one segment per step, done up to and including step `value`
 * and `surface-3` after; a `progressbar` (from 0: none done is valid) read out as `label`. Done is `primary` on
 * a phone and neutral `text-muted` on the console. `showCount` puts "5 / 7" beside it as text.
 */
export function SegmentedProgress({ value, max, label, showCount = false }: { value: number; max: number; label: string; showCount?: boolean }) {
  const bar = (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className={styles.progress}>
      {Array.from({ length: max }, (_, index) => (
        <span key={index} data-done={index < value} className={styles.segment} />
      ))}
    </div>
  );
  if (!showCount) return bar;
  return (
    <div className={styles.withCount}>
      {bar}
      <span aria-hidden="true" className={styles.count}>
        {`${value} / ${max}`}
      </span>
    </div>
  );
}
