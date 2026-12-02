import Link from "next/link";
import styles from "./wordmark.module.scss";

/**
 * The `>masterclass.quiz▌` wordmark: a home link with a red blinking cursor. `variant` `large` for the
 * login screen; `mark` for the logo mark alone (`>▌`), in the phone's header.
 */
export function Wordmark({
  href = "/",
  label = "Masterclass Quiz, home",
  variant = "default",
  title,
}: {
  href?: string;
  label?: string;
  variant?: "default" | "large" | "mark";
  /** A tooltip, where the mark stands alone (the console's icon rail). */
  title?: string;
}) {
  return (
    <Link href={href} className={[styles.brand, styles[variant]].filter(Boolean).join(" ")} aria-label={label} title={title}>
      <span aria-hidden="true" className={styles.prompt}>
        &gt;
      </span>
      {variant !== "mark" && (
        <>
          masterclass<span className={styles.dot}>.</span>quiz
        </>
      )}
      <span aria-hidden="true" className={styles.cursor} />
    </Link>
  );
}
