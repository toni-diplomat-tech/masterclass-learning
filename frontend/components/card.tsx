import type { HTMLAttributes } from "react";
import styles from "./card.module.scss";

/**
 * A raised surface (on the console: 8px corners, a border, no shadow). `glass` makes it frosted (sheets over
 * content; plain on the console); `padded={false}` for tables.
 */
export function Card({
  glass = false,
  padded = true,
  as: Tag = "section",
  className,
  ...props
}: HTMLAttributes<HTMLElement> & { glass?: boolean; padded?: boolean; as?: "section" | "article" | "div" }) {
  const classes = [styles.card, glass && styles.glass, padded && styles.padded, className].filter(Boolean).join(" ");
  return <Tag {...props} className={classes} />;
}
