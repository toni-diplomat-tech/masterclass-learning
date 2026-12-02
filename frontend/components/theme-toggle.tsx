"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { announceTheme, applyTheme, parseThemeCookie, themeCookie, THEMES, type Theme } from "@/lib/theme";
import { Icon, type IconName } from "./icon";
import styles from "./theme-toggle.module.scss";

const CHANGED = "mq-theme-change";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

const readTheme = () => parseThemeCookie(document.cookie);
// The server never knows the theme: it renders System, then the client corrects the toggle.
const serverTheme = (): Theme => "system";

// The cookie must be readable by the <head> script, so the browser sets it, not the server. Other windows of
// this browser (an open Projector screen) hear of it on the theme channel.
function chooseTheme(theme: Theme) {
  document.cookie = themeCookie(theme, location.protocol === "https:");
  applyTheme(theme);
  window.dispatchEvent(new Event(CHANGED));
  announceTheme(theme);
}

const LABELS: Record<Theme, string> = { system: "System", dark: "Dark", light: "Light" };
const ICONS: Record<Theme, IconName> = { system: "monitor", dark: "moon", light: "sun" };

/** System / Dark / Light, stored in the theme cookie and applied to <html> at once, here and in other windows that follow it. */
export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, readTheme, serverTheme);

  // In development, Strict Mode's remount resets <html> attributes: put the stored theme back.
  useLayoutEffect(() => applyTheme(readTheme()), []);

  return (
    <div role="radiogroup" aria-label="Theme" className={styles.toggle} data-testid="theme-toggle">
      {THEMES.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={theme === option}
          title={`${LABELS[option]} theme`}
          className={styles.option}
          onClick={() => chooseTheme(option)}
        >
          <Icon name={ICONS[option]} />
          <span className={styles.label}>{LABELS[option]}</span>
        </button>
      ))}
    </div>
  );
}
