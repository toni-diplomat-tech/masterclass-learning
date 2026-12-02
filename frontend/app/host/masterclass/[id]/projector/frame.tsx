import type { ReactNode } from "react";
import { Wordmark } from "@/components/wordmark";
import { Hint } from "@/components/text";
import styles from "./projector-screen.module.scss";

// The Projector screen's frame and its parts: rendered on the server (Draft, Closed, Loading) and in the
// browser (the live stages) alike, so nothing here uses state or effects. No links, buttons or theme toggle.

/**
 * The frame of every state: the header (`head`: where the Masterclass stands, and the corner Join code),
 * the body, and the bottom strip kept free for the connection pill (`strip`). `announcement` is the one
 * hidden polite status. The root is the projector surface, exactly one viewport, and never scrolls.
 */
export function ProjectorFrame({
  head,
  strip,
  announcement,
  children,
}: {
  head: ReactNode;
  strip?: ReactNode;
  announcement?: string;
  children: ReactNode;
}) {
  return (
    <main data-surface="projector" className={styles.screen}>
      <header className={styles.head}>{head}</header>
      {children}
      <div className={styles.strip}>{strip}</div>
      {announcement !== undefined && (
        <p role="status" className={styles.srOnly}>
          {announcement}
        </p>
      )}
    </main>
  );
}

/** Loading and Draft: the wordmark as text over a plain centred message; it faces the room, so no skeleton. */
export function PlainScreen({ children }: { children: ReactNode }) {
  return (
    <main data-surface="projector" className={`${styles.screen} ${styles.plain}`}>
      <Wordmark plain />
      {children}
    </main>
  );
}

/** Three breathing dots, "Loading…" for screen readers. */
export function LoadingScreen() {
  return (
    <PlainScreen>
      <p className={styles.dots} role="status">
        <span className={styles.srOnly}>Loading…</span>
        <i />
        <i />
        <i />
      </p>
    </PlainScreen>
  );
}

/** A Draft Masterclass: it does not switch by itself once opened. */
export function NotOpenYet({ name }: { name: string }) {
  return (
    <PlainScreen>
      <h1>Not open yet</h1>
      <p>{name}</p>
      <Hint>Reload this screen once the Masterclass is open.</Hint>
    </PlainScreen>
  );
}

/** The header's left side outside a Session: the Masterclass and its Course. */
export function MasterclassTitle({ name, courseTitle }: { name: string; courseTitle: string }) {
  return (
    <p className={styles.place}>
      <b>{name}</b>
      <span className={styles.course}>{courseTitle}</span>
    </p>
  );
}

/** The corner Join code: in the same place in every state while the Masterclass is Open. */
export function CornerCode({ address, joinCode }: { address: string; joinCode: string }) {
  return (
    <p className={styles.corner}>
      <span>
        Join at <b>{address}</b>
      </span>
      <strong>{joinCode}</strong>
    </p>
  );
}
