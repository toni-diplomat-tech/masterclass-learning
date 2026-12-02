"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/icon";
import styles from "./console.module.scss";

// The back office's own pages; Results and the projector view open from the Masterclasses page.
const PAGES = [
  { href: "/host", label: "Masterclasses", icon: "monitor" },
  { href: "/host/courses", label: "Courses", icon: "book" },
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
      {PAGES.map(({ href, label, icon }) => (
        <Link
          key={href}
          href={href}
          className={styles.navLink}
          aria-current={current === href ? "page" : undefined}
        >
          <Icon name={icon} />
          {label}
        </Link>
      ))}
    </nav>
  );
}
