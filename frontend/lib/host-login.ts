import { HOST_LOGIN_PATH } from "./host-cookie";

// Where the Host login sends the Host back to, as pure rules. proxy.ts and hostFetch build the login address
// with `next` (the page the Host was on) and `ended` (the backend refused the login, or it expired while a
// form was being sent); the login action checks `next` before going there. No next/* imports, so the proxy
// can use it.

/**
 * The request header that carries the page (path and query) to the server. proxy.ts sets it on every Host
 * request, overwriting whatever the browser sent, so hostFetch can build the same login address on a 401.
 */
export const HOST_PAGE_HEADER = "x-mq-host-page";

/** Where a login goes when there is no page to return to, or `next` is not a Host page. */
export const HOST_HOME = "/host";

const ANY_ORIGIN = "http://next.invalid";

/** The page a URL shows, to return to after login: its path and query, without Next's internal `_rsc`. */
export function pageOf(url: { pathname: string; search: string }): string {
  const params = new URLSearchParams(url.search);
  params.delete("_rsc");
  const query = params.toString();
  return query ? `${url.pathname}?${query}` : url.pathname;
}

/**
 * The page a login goes on to: `next` when it is `/host` or a path under `/host/` other than the login page,
 * with its query; anything else (another site, `//host`, a backslash, a `.` or `..` segment, not a string)
 * is `/host`, so the login can't be used as an open redirect.
 */
export function returnPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || /[\\\s\p{Cc}]/u.test(next)) return HOST_HOME;

  let url: URL;
  try {
    url = new URL(next, ANY_ORIGIN);
  } catch {
    return HOST_HOME;
  }
  // Same origin, and nothing the URL parser had to resolve or rewrite (dot segments, encoded dots).
  if (url.origin !== ANY_ORIGIN || `${url.pathname}${url.search}${url.hash}` !== next) return HOST_HOME;

  const { pathname } = url;
  const hostPage = pathname === HOST_HOME || pathname.startsWith(`${HOST_HOME}/`);
  const loginPage = pathname === HOST_LOGIN_PATH || pathname.startsWith(`${HOST_LOGIN_PATH}/`);
  return hostPage && !loginPage ? next : HOST_HOME;
}

/** The login page's address: `next` unless it is `/host`, and `ended=1` when the login has ended. */
export function loginAddress({ next, ended = false }: { next?: string | null; ended?: boolean }): string {
  const params = new URLSearchParams();
  const page = returnPath(next);
  if (page !== HOST_HOME) params.set("next", page);
  if (ended) params.set("ended", "1");
  const query = params.toString();
  return query ? `${HOST_LOGIN_PATH}?${query}` : HOST_LOGIN_PATH;
}

/** What a Host page is called in the login note ("Log in to go on to Courses."). */
export function pageName(page: string): string {
  const [, area, id, tab] = new URL(page, ANY_ORIGIN).pathname.split("/").filter(Boolean);
  if (area === undefined) return "Masterclasses";
  if (area === "courses") return id === undefined ? "Courses" : "the Course";
  if (area === "masterclass" && id !== undefined) {
    if (tab === "projector") return "the Projector screen";
    if (tab === "results") return "the Results";
    return "the Masterclass";
  }
  return "the page you were on";
}

/**
 * The note above the login form: that the login has ended (and anything just sent was lost), or where the
 * login goes on to; none for a bare `/host`, so a first visit and a logout show nothing.
 */
export function loginNote({ next, ended }: { next: string; ended: boolean }): string | null {
  const page = pageName(next);
  if (ended) return `Your login has ended. Log in again to go back to ${page}. Anything you just sent was not saved.`;
  return next === HOST_HOME ? null : `Log in to go on to ${page}.`;
}
