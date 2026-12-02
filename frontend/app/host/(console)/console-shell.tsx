"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/button";
import { Drawer } from "@/components/drawer";
import { Icon } from "@/components/icon";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/wordmark";
import { logout } from "../actions";
import { ConsoleNav } from "./console-nav";
import styles from "./console.module.scss";

const BRAND = "Masterclass Quiz, back office";
const MENU_ID = "console-menu";
const SIDEBAR_ID = "console-sidebar";

// From `lg` the sidebar starts open, from `md` to `lg` as a rail; the toggle flips whichever it is.
const WIDE = "(min-width: 64rem)";
const subscribeWide = (onChange: () => void) => {
  const query = matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const readWide = () => matchMedia(WIDE).matches;
const serverWide = () => true;

/**
 * The back office's frame on the console surface: one sidebar (Wordmark, the sections, "Open now", the theme
 * toggle and Log out), open from `lg`, an icon rail from `md` to `lg`, with a toggle from `md` up that a reload
 * resets; below `md` a top bar whose menu button opens the same sidebar in a `Drawer`. It renders the page's
 * `<main>`, capped at `$width-console`.
 */
export function ConsoleShell({ openNow, children }: { openNow: ReactNode; children: ReactNode }) {
  const [toggled, setToggled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const wide = useSyncExternalStore(subscribeWide, readWide, serverWide);
  const rail = wide === toggled; // Open by default when wide, a rail by default when not.

  return (
    <div data-surface="console" data-toggled={toggled || undefined} className={styles.shell}>
      <header className={styles.topBar}>
        <Button
          variant="ghost"
          icon="menu"
          aria-label="Menu"
          title="Menu"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          aria-controls={MENU_ID}
          onClick={() => setMenuOpen(true)}
        />
        <Wordmark href="/host" label={BRAND} />
      </header>

      <aside id={SIDEBAR_ID} className={styles.sidebar} aria-label="Sidebar">
        <SidebarContent
          openNow={openNow}
          toggle={
            <button
              type="button"
              className={`${styles.navLink} ${styles.railToggle}`}
              aria-controls={SIDEBAR_ID}
              aria-expanded={!rail}
              title={rail ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setToggled(!toggled)}
            >
              <Icon name="sidebar" />
              <span className={styles.label}>{rail ? "Expand sidebar" : "Collapse sidebar"}</span>
            </button>
          }
        />
      </aside>

      <Drawer id={MENU_ID} side="start" title="Menu" open={menuOpen} onClose={() => setMenuOpen(false)}>
        {/* Only while open, so the sidebar's links and test ids are not in the page twice. Choosing a link
            closes the menu (Log out leaves the page anyway); Enter on a link is a click too. */}
        {menuOpen && (
          // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
          <div
            className={styles.sheet}
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest("a")) setMenuOpen(false);
            }}
          >
            <SidebarContent openNow={openNow} />
          </div>
        )}
      </Drawer>

      <main className={styles.main}>{children}</main>
    </div>
  );
}

// What the sidebar and the phone menu share. `toggle` is the rail toggle, only in the sidebar.
function SidebarContent({ openNow, toggle }: { openNow: ReactNode; toggle?: ReactNode }) {
  return (
    <>
      <div className={styles.brand}>
        <span className={styles.wordmark}>
          <Wordmark href="/host" label={BRAND} />
        </span>
        <span className={styles.mark}>
          <Wordmark href="/host" label={BRAND} variant="mark" title="Masterclass Quiz" />
        </span>
      </div>
      <ConsoleNav openNow={openNow} />
      <div className={styles.foot}>
        <div className={styles.theme}>
          <ThemeToggle />
        </div>
        <form action={logout}>
          <button type="submit" className={styles.navLink} title="Log out">
            <Icon name="log-out" />
            <span className={styles.label}>Log out</span>
          </button>
        </form>
        {toggle}
      </div>
    </>
  );
}
