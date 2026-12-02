import Link from "next/link";
import styles from "./wordmark.module.scss";

/**
 * The `>masterclass.quiz▌` wordmark: a home link with a red blinking cursor. `large` for the login screen;
 * `mark` for the logo mark alone (`>▌`), in the phone's header.
 */
export function Wordmark({
  href = "/",
  label = "Masterclass Quiz, home",
  large = false,
  mark = false,
}: {
  href?: string;
  label?: string;
  large?: boolean;
  mark?: boolean;
}) {
  return (
    <Link
      href={href}
      className={[styles.brand, large && styles.large, mark && styles.mark].filter(Boolean).join(" ")}
      aria-label={label}
    >
      <span aria-hidden="true" className={styles.prompt}>
        &gt;
      </span>
      {!mark && (
        <>
          masterclass<span className={styles.dot}>.</span>quiz
        </>
      )}
      <span aria-hidden="true" className={styles.cursor} />
    </Link>
  );
}
