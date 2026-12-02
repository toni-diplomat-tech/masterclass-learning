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

/**
 * A date as the Host's browser says it ("2 Mar 2026"), in the browser's own time zone unless `timeZone` is
 * given; `locale` likewise defaults to the browser's. Only call it in the browser: the server's zone is not
 * the Host's.
 */
export function formatDate(iso: string, { locale, timeZone }: { locale?: string; timeZone?: string } = {}): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone }).format(new Date(iso));
}

/**
 * A time of day as the Host's browser says it ("14:32"), in the browser's own time zone unless `timeZone` is given;
 * `locale` likewise defaults to the browser's. Only call it in the browser: the server's zone is not the Host's.
 */
export function formatTime(iso: string, { locale, timeZone }: { locale?: string; timeZone?: string } = {}): string {
  return new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone }).format(new Date(iso));
}
