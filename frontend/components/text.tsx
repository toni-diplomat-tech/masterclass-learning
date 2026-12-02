import type { ReactNode } from "react";
import { Icon, type IconName } from "./icon";
import styles from "./text.module.scss";

/**
 * What a list, table or page says when it has nothing to show ("No Courses yet. Import one above."). Without a
 * `title` it is muted text at the size around it. With a `title` it is a dashed box: an optional `icon`, the
 * title, the `children` as its explanation and an optional `action` (a link or button the Host can act with).
 * `tone="error"` is a page that failed to load: an alert, with "Try again" as its action.
 */
export function EmptyState({
  testId,
  title,
  icon,
  action,
  tone,
  children,
}: {
  testId?: string;
  title?: string;
  icon?: IconName;
  action?: ReactNode;
  tone?: "error";
  children?: ReactNode;
}) {
  if (title === undefined) {
    return (
      <p data-testid={testId} className={styles.empty}>
        {children}
      </p>
    );
  }
  return (
    <div data-testid={testId} role={tone === "error" ? "alert" : undefined} className={`${styles.box} ${tone === "error" ? styles.error : ""}`}>
      {icon && (
        <span className={styles.boxIcon}>
          <Icon name={icon} size={20} />
        </span>
      )}
      <p className={styles.boxTitle}>{title}</p>
      {children !== undefined && <div className={styles.boxText}>{children}</div>}
      {action !== undefined && <div className={styles.boxAction}>{action}</div>}
    </div>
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
