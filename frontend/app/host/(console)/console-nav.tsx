"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import styles from "./console.module.scss";

// The back office's own pages; Results and the projector view open from the Masterclasses page.
const PAGES = [
  { href: "/host", label: "Masterclasses", Icon: MasterclassIcon },
  { href: "/host/courses", label: "Courses", Icon: CourseIcon },
] as const;

// The current page is only known once the path streams in; until then no link is marked.
export function ConsoleNav() {
  return (
    <Suspense fallback={<NavLinks current={null} />}>
      <CurrentNavLinks />
    </Suspense>
  );
}

function CurrentNavLinks() {
  return <NavLinks current={usePathname()} />;
}

function NavLinks({ current }: { current: string | null }) {
  return (
    <nav className={styles.nav} aria-label="Back office">
      {PAGES.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          className={styles.navLink}
          aria-current={current === href ? "page" : undefined}
        >
          <Icon />
          {label}
        </Link>
      ))}
    </nav>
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
