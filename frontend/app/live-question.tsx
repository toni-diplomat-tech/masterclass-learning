"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Countdown } from "@/components/countdown";
import { OptionTile, OptionTiles } from "@/components/option-tile";
import { Chips } from "@/components/page";
import { countdownState, hurrySecondsFor, type CountdownState } from "@/lib/countdown";
import type { QuestionStarted } from "@/lib/live-masterclass";
import styles from "./quiz.module.scss";

/** The Question's countdown on the server's clock (`serverNow`), ticking. For display only: the server decides. */
function useCountdown(question: QuestionStarted, serverNow: () => number): CountdownState {
  const [now, setNow] = useState(serverNow);

  useEffect(() => {
    const timer = setInterval(() => setNow(serverNow()), 200);
    return () => clearInterval(timer);
  }, [serverNow]);

  const deadline = Date.parse(question.deadline);
  return countdownState(deadline, now, hurrySecondsFor(Date.parse(question.startedAt), deadline));
}

/**
 * A running Question with its options and a countdown on the server's clock (`serverNow`), on the
 * projector (`large`) or a phone. With `onChoose` (the phone), the options are buttons until one is
 * `chosen`, they are `locked` (the phone has an Answer, joined too late to give one, or its time is up
 * on the server's clock) or the countdown shows time is up. `footer` goes under the options (the
 * projector's answer count, the phone's "Answer locked").
 */
export function LiveQuestion({
  question,
  serverNow,
  large = false,
  chosen = null,
  locked: answerLocked = false,
  onChoose,
  footer,
}: {
  question: QuestionStarted;
  serverNow: () => number;
  large?: boolean;
  chosen?: number | null;
  locked?: boolean;
  onChoose?: (position: number) => void;
  footer?: ReactNode;
}) {
  const countdown = useCountdown(question, serverNow);
  const locked = answerLocked || chosen !== null || countdown.phase === "timeUp";

  return (
    <section data-testid="question" className={[styles.question, large && styles.large].filter(Boolean).join(" ")}>
      <div className={styles.top}>
        <Chips items={[question.workshopTitle, `Question ${question.number} of ${question.questionCount}`, question.difficulty]} />
        <Countdown testId="countdown" state={countdown} large={large} />
      </div>
      <h2 data-testid="question-text" className={styles.questionText}>
        {question.text}
      </h2>
      <OptionTiles large={large}>
        {question.options.map((option) => (
          <OptionTile
            key={option.position}
            testId="option"
            position={option.position}
            state={chosen === option.position ? "selected" : "idle"}
            disabled={locked}
            onChoose={onChoose && (() => onChoose(option.position))}
          >
            {option.text}
          </OptionTile>
        ))}
      </OptionTiles>
      {footer && <div className={styles.footer}>{footer}</div>}
    </section>
  );
}
