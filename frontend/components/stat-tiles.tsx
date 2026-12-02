import Link from "next/link";
import type { ReactNode } from "react";
import { Meter } from "./meter";
import styles from "./stat-tiles.module.scss";

/**
 * A row of StatTiles, as a description list. `columns` 2, 3 or 4: on phones 2 and 3 stay in one row and 4
 * become two per row.
 */
export function StatTiles({ columns, label, children }: { columns: 2 | 3 | 4; label?: string; children: ReactNode }) {
  return (
    <dl aria-label={label} className={`${styles.tiles} ${styles[`columns${columns}`]}`}>
      {children}
    </dl>
  );
}

/**
 * One figure: a small `label` over its `value` (semibold, tabular), an optional `hint` under it and a neutral
 * `meter` (`value` of `max`; the figure in `value` says the number). With `href` the figure is a link.
 */
export function StatTile({
  label,
  value,
  hint,
  meter,
  href,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  meter?: { value: number; max: number };
  href?: string;
}) {
  return (
    <div className={styles.tile}>
      <dt className={styles.label}>{label}</dt>
      <dd className={styles.value}>
        {href === undefined ? (
          value
        ) : (
          <Link href={href} className={styles.link}>
            {value}
          </Link>
        )}
      </dd>
      {meter && (
        <dd className={styles.meter}>
          <Meter value={meter.value} max={meter.max} />
        </dd>
      )}
      {hint !== undefined && <dd className={styles.hint}>{hint}</dd>}
    </div>
  );
}
