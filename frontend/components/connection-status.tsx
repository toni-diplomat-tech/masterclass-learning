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

// The Host control screen's: the Session runs on the server, whatever this screen does; never lost (it keeps trying).
const CONSOLE_COPY: Record<Exclude<Connection, "live">, string> = {
  connecting: "Connecting to live updates…",
  reconnecting: "Reconnecting… the Session carries on without this screen.",
  lost: "Reconnecting… the Session carries on without this screen.",
};

// The Projector screen's: it faces a room, has no Answer to keep safe, and is never lost (it keeps trying).
const PILL_COPY: Record<Exclude<Connection, "live">, string> = {
  connecting: "Connecting to live updates…",
  reconnecting: "Reconnecting to live updates…",
  lost: "Reconnecting to live updates…",
};

/**
 * A live screen's link to live updates, announced as a status. Nothing while live; a drop shorter than a
 * second never shows. `quiet` (the phone) is a muted line until the connection is lost, then a Notice that
 * offers to reload the page. The two Host screens retry forever, so they offer no Reload: `console` (the Host
 * control screen) is a `warning` Notice saying the Session carries on; `pill` (the Projector screen) is a
 * small `warning` pill for its bottom strip.
 */
export function ConnectionStatus({ connection, variant }: { connection: Connection; variant: "quiet" | "pill" | "console" }) {
  if (connection === "live") return null;
  if (variant === "console") {
    return (
      <Notice role="status" data-testid="connection-status" tone="warning" className={styles.delayed}>
        {CONSOLE_COPY[connection]}
      </Notice>
    );
  }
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
      className={`${styles.delayed} ${styles.row}`}
    >
      <span>{COPY[connection]}</span>
      {reload}
    </Notice>
  );
}
