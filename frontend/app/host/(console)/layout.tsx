import { Button } from "@/components/button";
import { Pill } from "@/components/pill";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/wordmark";
import { logout } from "../actions";
import { ConsoleNav } from "./console-nav";
import styles from "./console.module.scss";

// The Host console (back office and Results): a sidebar of its own, unlike the Participant screens.
// On a phone the sidebar folds into a top bar.
export default function HostConsoleLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.shell}>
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
