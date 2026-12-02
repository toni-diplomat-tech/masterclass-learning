"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/icon";
import { consoleSection, type ConsoleSection } from "@/lib/console-section";
import styles from "./console.module.scss";

// The back office's sections. A Masterclass's own pages belong to Masterclasses.
const SECTIONS: { section: ConsoleSection; href: string; label: string; icon: IconName }[] = [
  { section: "masterclasses", href: "/host", label: "Masterclasses", icon: "monitor" },
  { section: "courses", href: "/host/courses", label: "Courses", icon: "book" },
];

/**
 * The sidebar's links: the sections, then the "Open now" shortcut (`openNow`, streamed in by the layout).
 * The current section is only known once the path streams in; until then no link is marked.
 */
export function ConsoleNav({ openNow }: { openNow: ReactNode }) {
  return (
    <nav className={styles.nav} aria-label="Back office">
      <Suspense fallback={<SectionLinks current={null} />}>
        <CurrentSectionLinks />
      </Suspense>
      {openNow}
    </nav>
  );
}

function CurrentSectionLinks() {
  return <SectionLinks current={consoleSection(usePathname())} />;
}

function SectionLinks({ current }: { current: ConsoleSection | null }) {
  return (
    <ul className={styles.links}>
      {SECTIONS.map(({ section, href, label, icon }) => (
        <li key={section}>
          <Link
            href={href}
            title={label}
            className={styles.navLink}
            aria-current={current === section ? "page" : undefined}
          >
            <Icon name={icon} />
            <span className={styles.label}>{label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
