import { ThemeToggle } from "./theme-toggle";
import { Wordmark } from "./wordmark";
import styles from "./app-header.module.scss";

/** The frosted top bar on the Participant screens and the projector: the wordmark (home) and the theme toggle. */
export function AppHeader() {
  return (
    <header className={styles.header}>
      <Wordmark />
      <ThemeToggle />
    </header>
  );
}
