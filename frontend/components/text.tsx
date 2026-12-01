import type { ReactNode } from "react";
import styles from "./text.module.scss";

/** What a list or table says when it has nothing to show ("No Courses yet. Import one above."). */
export function EmptyState({ testId, children }: { testId?: string; children: ReactNode }) {
  return (
    <p data-testid={testId} className={styles.empty}>
      {children}
    </p>
  );
}

/** A small muted line that explains or guides ("A Difficulty with too few Questions is filled from the others."). */
export function Hint({ testId, children }: { testId?: string; children: ReactNode }) {
  return (
    <p data-testid={testId} className={styles.hint}>
      {children}
    </p>
  );
}
