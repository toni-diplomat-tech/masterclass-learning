import { Button } from "@/components/button";
import { Pill } from "@/components/pill";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/wordmark";
import { logout } from "../actions";
import { ConsoleNav } from "./console-nav";
import styles from "./console.module.scss";

// The Host console (back office and Results): a sidebar of its own, unlike the Participant screens.
// On a phone the sidebar folds into a top bar. Its root declares the console surface, so the sidebar, the pages
// and their dialogs get the console's sizes, type and shapes (the `Page` inside still says `phone`; harmless,
// as `on-console` rules look for the surface on any ancestor).
export default function HostConsoleLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-surface="console" className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <Wordmark href="/host" label="Masterclass Quiz, back office" />
          <Pill tone="primary">Host</Pill>
        </div>
        <ConsoleNav />
        <div className={styles.footer}>
          <ThemeToggle />
          <form action={logout}>
            <Button type="submit" variant="ghost">
              Log out
            </Button>
          </form>
        </div>
      </aside>
      <div className={styles.content}>{children}</div>
    </div>
  );
}
