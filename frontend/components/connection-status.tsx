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

/**
 * A live screen's link to live updates, announced as a status. Nothing while live; a drop shorter than a
 * second never shows. `banner` (the projector) is prominent; `quiet` (the phone) is a muted line until the
 * connection is lost, then a Notice. Once lost, both offer to reload the page.
 */
export function ConnectionStatus({ connection, variant }: { connection: Connection; variant: "banner" | "quiet" }) {
  if (connection === "live") return null;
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
