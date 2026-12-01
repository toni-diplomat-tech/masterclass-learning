import type { ReactNode } from "react";
import type { MasterclassStatus as Status } from "@/lib/domain";
import { masterclassStatusLabel, statusTone } from "@/lib/masterclass-status";
import styles from "./pill.module.scss";

/** A Pill's tone: `neutral` (surface), `success` (green fill), `muted` (grey outline), `primary` (red fill). */
export type PillTone = "neutral" | "success" | "muted" | "primary";

/**
 * A small rounded label in a `tone`. `label` replaces the visible text for screen readers when that text is
 * short for a longer term: the visible text is hidden from them and the label read as text.
 */
export function Pill({ tone, label, children }: { tone: PillTone; label?: string; children: ReactNode }) {
  const className = `${styles.pill} ${styles[tone]}`;
  if (label === undefined) return <span className={className}>{children}</span>;
  return (
    <span className={className}>
      <span aria-hidden="true">{children}</span>
      <span className={styles.srOnly}>{label}</span>
    </span>
  );
}

/** A Masterclass's status as a Pill: Draft neutral, Open green, Closed a muted outline; read out in full. */
export function MasterclassStatus({ status }: { status: Status }) {
  return (
    <Pill tone={statusTone(status)} label={masterclassStatusLabel(status)}>
      {status}
    </Pill>
  );
}
