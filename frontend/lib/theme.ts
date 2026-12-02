// The colour theme: System (follow the device), Dark or Light. An explicit choice lives in a cookie the
// browser reads and writes itself; the server never reads it, so every route keeps its static shell.
// System is the absence of the cookie and of <html data-theme>, handled by a CSS media query.

export const THEME_COOKIE = "mq_theme";

export const THEMES = ["system", "dark", "light"] as const;
export type Theme = (typeof THEMES)[number];

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** The theme stored in a `document.cookie` string; System when there is none or it is unknown. */
export function parseThemeCookie(cookieHeader: string): Theme {
  for (const part of cookieHeader.split(";")) {
    const [name, ...value] = part.trim().split("=");
    if (name !== THEME_COOKIE) continue;
    const theme = value.join("=");
    return theme === "dark" || theme === "light" ? theme : "system";
  }
  return "system";
}

/** The `document.cookie` assignment that stores a theme (System deletes the cookie). */
export function themeCookie(theme: Theme, secure: boolean): string {
  const attributes = `; path=/; SameSite=Lax${secure ? "; Secure" : ""}`;
  return theme === "system"
    ? `${THEME_COOKIE}=; max-age=0${attributes}`
    : `${THEME_COOKIE}=${theme}; max-age=${ONE_YEAR_SECONDS}${attributes}`;
}

/**
 * The blocking <head> script: applies the stored theme to <html> before first paint, so there is no
 * flash of the wrong theme. Kept tiny and dependency-free; it must not throw.
 */
export const THEME_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=(dark|light)(?:;|$)/);if(m)document.documentElement.setAttribute("data-theme",m[1])}catch(e){}})()`;

/** Shows a theme on <html>: Dark or Light as `data-theme`; System as none, so the media query decides. */
export function applyTheme(theme: Theme, root: Element = document.documentElement): void {
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
}

/**
 * The `BroadcastChannel` a theme choice is posted on, so another window of the same browser (an open
 * Projector screen, which has no toggle) follows it at once. The cookie alone would wait for a reload.
 */
export const THEME_CHANNEL = "mq-theme";

/** The message that says a theme was chosen. */
export type ThemeMessage = { theme: Theme };

/** The theme a channel message names; null for anything else on the channel. */
export function themeFromMessage(data: unknown): Theme | null {
  if (typeof data !== "object" || data === null || !("theme" in data)) return null;
  const { theme } = data;
  return THEMES.find((known) => known === theme) ?? null;
}

/** Tells the other windows of this browser that `theme` was chosen. Does nothing without BroadcastChannel. */
export function announceTheme(theme: Theme): void {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(THEME_CHANNEL);
  // A BroadcastChannel reaches only this origin and takes no target origin (the rule is for window.postMessage).
  // oxlint-disable-next-line unicorn/require-post-message-target-origin
  channel.postMessage({ theme } satisfies ThemeMessage);
  channel.close();
}

/**
 * Calls `onTheme` with each theme chosen in another window of this browser, until the returned stop is
 * called. Does nothing without BroadcastChannel.
 */
export function followTheme(onTheme: (theme: Theme) => void): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel(THEME_CHANNEL);
  channel.addEventListener("message", (event: MessageEvent<unknown>) => {
    const theme = themeFromMessage(event.data);
    if (theme) onTheme(theme);
  });
  return () => channel.close();
}
