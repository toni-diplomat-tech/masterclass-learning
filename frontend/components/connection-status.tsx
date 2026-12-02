"use client";

import type { Connection } from "@/lib/live-masterclass";
import { Button } from "./button";
import { Notice } from "./notice";
import styles from "./connection-status.module.scss";

const COPY: Record<Exclude<Connection, "live">, string> = {
  connecting: "Connecting to live updates…",
  reconnecting: "Reconnecting… your Answer is safe",
  lost: "Lost connection to live updates.",
};

// The Projector screen's: it faces a room, has no Answer to keep safe, and is never lost (it keeps trying).
const PILL_COPY: Record<Exclude<Connection, "live">, string> = {
  connecting: "Connecting to live updates…",
  reconnecting: "Reconnecting to live updates…",
  lost: "Reconnecting to live updates…",
};

/**
 * A live screen's link to live updates, announced as a status. Nothing while live; a drop shorter than a
 * second never shows. `banner` (today's Host live screen) is prominent; `quiet` (the phone) is a muted line
 * until the connection is lost, then a Notice. Once lost, both offer to reload the page. `pill` (the
 * Projector screen) is a small `warning` pill for its bottom strip, with no Reload: that screen retries forever.
 */
export function ConnectionStatus({ connection, variant }: { connection: Connection; variant: "banner" | "quiet" | "pill" }) {
  if (connection === "live") return null;
  if (variant === "pill") {
    return (
      <p role="status" data-testid="connection-status" className={`${styles.delayed} ${styles.pill}`}>
        {PILL_COPY[connection]}
      </p>
    );
  }
  const lost = connection === "lost";
  const reload = lost && (
    <Button size="md" variant="secondary" onClick={() => window.location.reload()}>
      Reload
    </Button>
  );

  if (variant === "quiet" && !lost) {
    return (
      <p role="status" data-testid="connection-status" className={`${styles.delayed} ${styles.quiet}`}>
        {COPY[connection]}
      </p>
    );
  }

  return (
    <Notice
      role="status"
      data-testid="connection-status"
      tone={lost ? "error" : "info"}
      className={[styles.delayed, styles.row, variant === "banner" && styles.banner].filter(Boolean).join(" ")}
    >
      <span>{COPY[connection]}</span>
      {reload}
    </Notice>
  );
}
