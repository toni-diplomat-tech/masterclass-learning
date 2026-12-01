import type { CountdownState } from "@/lib/countdown";
import styles from "./countdown.module.scss";

/**
 * A Question's countdown: whole seconds in a mono ring, red and pulsing while it hurries, "Time's up"
 * at the deadline. `large` on the projector. Work out the state with `countdownState()` on the server's
 * clock; this only shows it.
 */
export function Countdown({ state, large = false, testId }: { state: CountdownState; large?: boolean; testId?: string }) {
  const className = [styles.countdown, large && styles.large, state.phase !== "running" && styles[state.phase]].filter(Boolean).join(" ");
  return (
    <p data-testid={testId} aria-live="polite" className={className}>
      {state.phase === "timeUp" ? "Time's up" : state.seconds}
    </p>
  );
}
