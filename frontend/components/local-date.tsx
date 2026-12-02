"use client";

import { useSyncExternalStore } from "react";
import { formatDate, formatTime } from "@/lib/format";

const neverChanges = () => () => {};

/**
 * A UTC time as a date in the Host's browser, in its own locale and time zone, inside `<time>`. The server
 * does not know the zone, so it renders the element empty and the browser fills it in on hydration.
 */
export function LocalDate({ iso }: { iso: string }) {
  const text = useSyncExternalStore(neverChanges, () => formatDate(iso), () => "");
  return <time dateTime={iso}>{text}</time>;
}

/** A UTC time as a time of day in the Host's browser ("14:32"), in its own locale and time zone, as LocalDate. */
export function LocalTime({ iso }: { iso: string }) {
  const text = useSyncExternalStore(neverChanges, () => formatTime(iso), () => "");
  return <time dateTime={iso}>{text}</time>;
}
