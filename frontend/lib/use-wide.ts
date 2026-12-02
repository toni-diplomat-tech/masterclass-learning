import { useSyncExternalStore } from "react";

// From `lg` (64rem) up: the console's desktop layout. Browser only; the server renders as wide.
const WIDE = "(min-width: 64rem)";

const subscribe = (onChange: () => void) => {
  const query = matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const read = () => matchMedia(WIDE).matches;
const serverRead = () => true;

/** Whether the window is `lg` wide or more, following it as it changes; true while rendering on the server. */
export function useWide(): boolean {
  return useSyncExternalStore(subscribe, read, serverRead);
}
