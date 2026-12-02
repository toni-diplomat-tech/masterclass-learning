import Link from "next/link";
import styles from "./wordmark.module.scss";

/**
 * The `>masterclass.quiz▌` wordmark: a home link with a red blinking cursor. `variant` `mark` for the logo
 * mark alone (`>▌`), in the phone's header. `plain` renders it as text, not a link (the Projector screen,
 * which has no links): it reads "masterclass.quiz".
 */
export function Wordmark({
  href = "/",
  label = "Masterclass Quiz, home",
  variant = "default",
  title,
  plain = false,
}: {
  href?: string;
  label?: string;
  variant?: "default" | "mark";
  /** A tooltip, where the mark stands alone (the console's icon rail). */
  title?: string;
  plain?: boolean;
}) {
  const className = [styles.brand, styles[variant]].filter(Boolean).join(" ");
  const content = (
    <>
      <span aria-hidden="true" className={styles.prompt}>
        &gt;
      </span>
      {variant !== "mark" && (
        <>
          masterclass<span className={styles.dot}>.</span>quiz
        </>
      )}
      <span aria-hidden="true" className={styles.cursor} />
    </>
  );
  if (plain) return <p className={className}>{content}</p>;
  return (
    <Link href={href} className={className} aria-label={label} title={title}>
      {content}
    </Link>
  );
}
