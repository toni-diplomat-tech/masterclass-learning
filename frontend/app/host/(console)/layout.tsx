import Link from "next/link";
import { Button } from "@/components/button";
import { Pill } from "@/components/pill";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/wordmark";
import { logout } from "../actions";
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
        <nav className={styles.nav} aria-label="Back office">
          <Link href="/host#masterclasses" className={styles.navLink}>
            <MasterclassIcon />
            Masterclasses
          </Link>
          <Link href="/host#courses" className={styles.navLink}>
            <CourseIcon />
            Courses
          </Link>
        </nav>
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

const icon = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

function MasterclassIcon() {
  return (
    <svg {...icon}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </svg>
  );
}

function CourseIcon() {
  return (
    <svg {...icon}>
      <path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z" />
      <path d="M4 21V5M9 8h7" />
    </svg>
  );
}
