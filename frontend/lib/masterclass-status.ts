import type { PillTone } from "@/components/pill";
import type { MasterclassStatus } from "./domain";

// Runtime-neutral, so the browser and server share it.

const TONES: Record<MasterclassStatus, PillTone> = { Draft: "neutral", Open: "success", Closed: "muted" };

/** The pill tone of a Masterclass status: Draft neutral, Open green, Closed a muted outline. */
export function statusTone(status: MasterclassStatus): PillTone {
  return TONES[status];
}

/** The status's full glossary term ("Masterclass Closed"), for screen readers. */
export function masterclassStatusLabel(status: MasterclassStatus): string {
  return `Masterclass ${status}`;
}
