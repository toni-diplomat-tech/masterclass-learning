"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/button";
import styles from "./course-page.module.scss";

// The Workshops section: its heading, "Show all Lessons" (or "Hide all Lessons" once every Workshop is open)
// and the Workshops' <details>, with the column heads from `md`. Each <details> still opens on its own; the
// button follows them through their `toggle` events.
export function WorkshopList({ children }: { children: ReactNode }) {
  const list = useRef<HTMLDivElement>(null);
  const [allOpen, setAllOpen] = useState(false);

  // `toggle` does not bubble, so the list listens in the capture phase.
  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const follow = () => setAllOpen(workshopsIn(element).every((details) => details.open));
    element.addEventListener("toggle", follow, true);
    return () => element.removeEventListener("toggle", follow, true);
  }, []);

  const showAll = (open: boolean) => {
    if (list.current) for (const details of workshopsIn(list.current)) details.open = open;
    setAllOpen(open);
  };

  return (
    <section aria-labelledby="workshops" className={styles.section}>
      <div className={styles.sectionHead}>
        <h2 id="workshops">Workshops</h2>
        <Button variant="ghost" onClick={() => showAll(!allOpen)}>
          {allOpen ? "Hide all Lessons" : "Show all Lessons"}
        </Button>
      </div>
      <div ref={list} className={styles.workshops}>
        <div className={`${styles.row} ${styles.columnHeads}`} aria-hidden="true">
          <span>Workshop</span>
          <span>Easy</span>
          <span>Medium</span>
          <span>Hard</span>
        </div>
        {children}
      </div>
    </section>
  );
}

function workshopsIn(element: HTMLElement): HTMLDetailsElement[] {
  return Array.from(element.querySelectorAll("details"));
}
