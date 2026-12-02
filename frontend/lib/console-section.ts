// Runtime-neutral, so the browser and server share it.

/** A section of the back office, as the sidebar lists them. */
export type ConsoleSection = "masterclasses" | "courses";

/**
 * The sidebar section a back office path belongs to: `/host` and every page of a Masterclass under
 * `/host/masterclass/` are Masterclasses; `/host/courses` and the pages under it are Courses. Anything else
 * (the login, a path not yet known while it streams in) marks no section.
 */
export function consoleSection(pathname: string | null): ConsoleSection | null {
  if (pathname === null) return null;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === "/host" || path.startsWith("/host/masterclass/")) return "masterclasses";
  if (path === "/host/courses" || path.startsWith("/host/courses/")) return "courses";
  return null;
}
