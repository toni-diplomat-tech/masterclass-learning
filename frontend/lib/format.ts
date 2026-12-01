// How numbers and names read on every screen. Runtime-neutral: the server and the browser share it.

/** What a table cell shows for a value that isn't there (no Join code yet, no Answers to count). */
export const MISSING = "–";

/** A percentage as "75%", or the dash when there is nothing to count. */
export function formatPercent(percent: number | null): string {
  return percent === null ? MISSING : `${percent}%`;
}

/** A Workshop as "01 Title", the same on every screen. */
export function workshopLabel(number: number, title: string): string {
  return `${String(number).padStart(2, "0")} ${title}`;
}
