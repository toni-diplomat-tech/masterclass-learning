import styles from "./skeleton.module.scss";

/**
 * Loading, in the shape of what comes: `text` (lines), `tiles` (a row of StatTiles) or `table` (rows), `count`
 * of them. Grey `surface-2` blocks hidden from screen readers, with one hidden "Loading…" status; they pulse
 * only behind the `motion` mixin.
 */
export function Skeleton({ kind, count = 3 }: { kind: "text" | "tiles" | "table"; count?: number }) {
  return (
    <div className={`${styles.skeleton} ${styles[kind]}`}>
      <span role="status" className={styles.srOnly}>
        Loading…
      </span>
      {Array.from({ length: count }, (_, index) => (
        <span key={index} aria-hidden="true" className={styles.block} />
      ))}
    </div>
  );
}
