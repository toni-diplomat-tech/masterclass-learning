import type { HTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "./icon";
import styles from "./notice.module.scss";

export type NoticeTone = "info" | "success" | "warning" | "error" | "primary";

const ICONS: Record<NoticeTone, IconName> = {
  info: "info",
  success: "check",
  warning: "alert",
  error: "error",
  primary: "arrow-right",
};

/**
 * Status or alert text with a coloured edge: `error` for problems (`danger` red), `warning` for something to
 * check (amber: a late Question Reveal), `success` for done (green), `primary` for the one thing to act on next
 * (red, like the main action), `info` for everything else (neutral, never blue). `action` is a control at its
 * end (Resume, See Results, Reload). Keep the role (`alert`/`status`) on it where the screen reader needs it.
 *
 * On the console it is the banner: a tinted background, a 3px edge and an icon per tone. On the phone and
 * the projector it keeps its plain look (no icon), and the children take part in a `className` layout.
 */
export function Notice({
  tone = "info",
  action,
  className,
  children,
  ...props
}: HTMLAttributes<HTMLElement> & { tone?: NoticeTone; action?: ReactNode }) {
  return (
    <div {...props} className={[styles.notice, styles[tone], className].filter(Boolean).join(" ")}>
      <Icon name={ICONS[tone]} className={styles.icon} />
      <div className={styles.body}>{children}</div>
      {action !== undefined && <div className={styles.action}>{action}</div>}
    </div>
  );
}
