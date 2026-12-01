import Link from "next/link";
import styles from "./wordmark.module.scss";

/** The `>masterclass.quiz▌` wordmark: a home link with a red blinking cursor. `large` for the login screen. */
export function Wordmark({ href = "/", label = "Masterclass Quiz, home", large = false }: { href?: string; label?: string; large?: boolean }) {
  return (
    <Link href={href} className={[styles.brand, large && styles.large].filter(Boolean).join(" ")} aria-label={label}>
      <span aria-hidden="true" className={styles.prompt}>
        &gt;
      </span>
      masterclass<span className={styles.dot}>.</span>quiz
      <span aria-hidden="true" className={styles.cursor} />
    </Link>
  );
}
