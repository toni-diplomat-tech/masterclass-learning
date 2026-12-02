"use client";

import { useEffect } from "react";
import { applyTheme, followTheme } from "@/lib/theme";

/**
 * Follows a theme chosen in another window of this browser (the Host console's toggle) at once, without a
 * reload: the Projector screen has no toggle of its own. Renders nothing.
 */
export function FollowTheme() {
  useEffect(() => followTheme((theme) => applyTheme(theme)), []);
  return null;
}
