import type { ReactNode } from "react";
import type { MasterclassStatus as Status } from "@/lib/domain";
import { masterclassStatusLabel, statusTone } from "@/lib/masterclass-status";
import styles from "./pill.module.scss";

/**
 * A Pill's tone: `neutral` (surface), `success` (green fill; on the console a green tint), `muted` (grey
 * outline), `primary` (red fill).
 */
export type PillTone = "neutral" | "success" | "muted" | "primary";

/** A mark before a Pill's text, on the console only: a solid `dot` or a dashed `ring`. */
export type PillMark = "dot" | "ring";

/**
 * A small rounded label in a `tone`: uppercase on the phone and the projector, sentence case on the console.
 * `label` replaces the visible text for screen readers when that text is short for a longer term: the
 * visible text is hidden from them and the label read as text. `mark` adds a dot or ring on the console.
 */
export function Pill({ tone, label, mark, children }: { tone: PillTone; label?: string; mark?: PillMark; children: ReactNode }) {
  const className = `${styles.pill} ${styles[tone]}`;
  const marker = mark && <span className={`${styles.mark} ${styles[mark]}`} aria-hidden="true" />;
  if (label === undefined) {
    return (
      <span className={className}>
        {marker}
        {children}
      </span>
    );
  }
  return (
    <span className={className}>
      {marker}
      <span aria-hidden="true">{children}</span>
      <span className={styles.srOnly}>{label}</span>
    </span>
  );
}

// Open is live (a solid dot), Draft not yet (a dashed ring), Closed done (no mark, an outline).
const MARKS: Record<Status, PillMark | undefined> = { Open: "dot", Draft: "ring", Closed: undefined };

/**
 * A Masterclass's status as a Pill: Draft neutral, Open green, Closed a muted outline (on the console, Open
 * has a solid dot on a green tint and Draft a dashed ring); read out in full.
 */
export function MasterclassStatus({ status }: { status: Status }) {
  return (
    <Pill tone={statusTone(status)} label={masterclassStatusLabel(status)} mark={MARKS[status]}>
      {status}
    </Pill>
  );
}
