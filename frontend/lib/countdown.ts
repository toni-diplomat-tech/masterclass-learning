// A Question's countdown, in whole seconds on the server's clock. For display only (the live Masterclass
// module locks the tiles); the server decides whether an Answer was in time.

import { useEffect, useState } from "react";

/** Counting down, in the last seconds (`hurry`), or at the deadline (`timeUp`, `seconds` 0). */
export type CountdownPhase = "running" | "hurry" | "timeUp";

export type CountdownState = { phase: CountdownPhase; seconds: number };

/** The most seconds a countdown hurries for. */
const MAX_HURRY_SECONDS = 5;

/**
 * Where a countdown to `deadlineMs` stands at `nowMs` (pass the server's time now, corrected for this
 * device's clock offset): whole seconds left, rounded up, and its phase. It hurries once the seconds
 * shown reach `hurrySeconds`.
 */
export function countdownState(deadlineMs: number, nowMs: number, hurrySeconds: number): CountdownState {
  const seconds = Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
  if (seconds === 0) return { phase: "timeUp", seconds };
  return { phase: seconds <= hurrySeconds ? "hurry" : "running", seconds };
}

/** How long a Question's countdown hurries for: a third of its time limit, at most 5 seconds. */
export function hurrySecondsFor(startedAtMs: number, deadlineMs: number): number {
  return Math.min(MAX_HURRY_SECONDS, (deadlineMs - startedAtMs) / 1000 / 3);
}

/**
 * A Question's countdown on the server's clock (`serverNow`), ticking. For display only: the server decides.
 * Call it inside a client component.
 */
export function useCountdown(question: { startedAt: string; deadline: string }, serverNow: () => number): CountdownState {
  const [now, setNow] = useState(serverNow);

  useEffect(() => {
    const timer = setInterval(() => setNow(serverNow()), 200);
    return () => clearInterval(timer);
  }, [serverNow]);

  const deadline = Date.parse(question.deadline);
  return countdownState(deadline, now, hurrySecondsFor(Date.parse(question.startedAt), deadline));
}
