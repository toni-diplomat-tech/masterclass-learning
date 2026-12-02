import type { ReactNode } from "react";
import { Wordmark } from "./wordmark";
import styles from "./phone-shell.module.scss";

/**
 * A Participant's screen, app-like: exactly one viewport tall, and the document never scrolls. A fixed
 * header (the logo mark, home, and the joined Participant's `nickname`), then `pinned` (the running
 * Question's meta row with its countdown, always in view), then the content, which scrolls on its own when
 * it overflows. `width` is the content's column: `phone`, or `text` for reading (the Recap). The <main> is
 * the phone surface.
 */
export function PhoneShell({
  nickname,
  pinned,
  width = "phone",
  children,
}: {
  nickname?: string;
  pinned?: ReactNode;
  width?: "phone" | "text";
  children: ReactNode;
}) {
  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <Wordmark variant="mark" />
        {nickname !== undefined && (
          <p data-testid="nickname" className={styles.nickname}>
            {nickname}
          </p>
        )}
      </header>
      <main data-surface="phone" className={styles.main}>
        {pinned !== undefined && <div className={`${styles.pinned} ${styles.phone}`}>{pinned}</div>}
        <div className={styles.scroll}>
          <div className={`${styles.content} ${styles[width]}`}>{children}</div>
        </div>
      </main>
    </div>
  );
}
