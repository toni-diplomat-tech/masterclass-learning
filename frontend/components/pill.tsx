import type { ReactNode } from "react";
import type { MasterclassStatus as Status } from "@/lib/domain";
import { masterclassStatusLabel, statusTone, type PillTone } from "@/lib/masterclass-status";
import styles from "./pill.module.scss";

/**
 * A small rounded label: `neutral` (surface), `success` (green fill), `muted` (grey outline), `primary`
 * (red fill). `label` replaces the visible text for screen readers when that text is short for a longer term.
 */
export function Pill({ tone, label, children }: { tone: PillTone; label?: string; children: ReactNode }) {
  const className = `${styles.pill} ${styles[tone]}`;
  if (label === undefined) return <span className={className}>{children}</span>;
  return (
    <span role="img" aria-label={label} className={className}>
      {children}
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
