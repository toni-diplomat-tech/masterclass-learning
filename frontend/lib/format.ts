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

/** A file's size in decimal units, as the 5 MB cap counts them: "184 KB", "4.9 MB" (at least "1 KB"). */
export function formatFileSize(bytes: number): string {
  if (bytes < 999_500) return `${Math.max(1, Math.round(bytes / 1000))} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
