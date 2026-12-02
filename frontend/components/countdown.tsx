import type { CountdownState } from "@/lib/countdown";
import { Ring } from "./ring";
import styles from "./countdown.module.scss";

/**
 * A Question's countdown: whole seconds in a mono ring, red and pulsing while it hurries, a muted 0 at
 * the deadline; larger on the projector surface. Work out the state with `countdownState()` on the server's
 * clock; this only shows it. With `limitSeconds` (the Question's time limit) the ring is a Ring that empties
 * as time runs out. `announce` (the default) makes it a polite live region; the Projector screen turns it
 * off, since a room's screen reader would hear every second.
 */
export function Countdown({
  state,
  testId,
  limitSeconds,
  announce = true,
}: {
  state: CountdownState;
  testId?: string;
  limitSeconds?: number;
  announce?: boolean;
}) {
  const className = [styles.countdown, limitSeconds !== undefined && styles.ringed, state.phase !== "running" && styles[state.phase]]
    .filter(Boolean)
    .join(" ");
  return (
    <p data-testid={testId} aria-live={announce ? "polite" : undefined} className={className}>
      {limitSeconds === undefined ? (
        state.seconds
      ) : (
        <Ring value={state.seconds} max={limitSeconds} tone={state.phase === "hurry" ? "primary" : "neutral"}>
          {state.seconds}
        </Ring>
      )}
    </p>
  );
}
