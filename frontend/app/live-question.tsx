"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Countdown } from "@/components/countdown";
import { OptionTile, OptionTiles } from "@/components/option-tile";
import { countdownState, hurrySecondsFor, type CountdownState } from "@/lib/countdown";
import type { QuestionStarted } from "@/lib/live-masterclass";
import { QuestionChips } from "./question-chips";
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
 * projector or a phone (the surface its Page declares). With `onChoose` (the phone), the options are buttons until one is
 * `chosen`, they are `locked` (the phone has an Answer, joined too late to give one, or its time is up
 * on the server's clock) or the countdown shows time is up. `footer` goes under the options (the
 * projector's answer count, the phone's "Answer locked").
 */
export function LiveQuestion({
  question,
  serverNow,
  chosen = null,
  locked: answerLocked = false,
  onChoose,
  footer,
}: {
  question: QuestionStarted;
  serverNow: () => number;
  chosen?: number | null;
  locked?: boolean;
  onChoose?: (position: number) => void;
  footer?: ReactNode;
}) {
  const countdown = useCountdown(question, serverNow);
  const locked = answerLocked || chosen !== null || countdown.phase === "timeUp";

  return (
    <section data-testid="question" className={styles.question}>
      <div className={styles.top}>
        <QuestionChips question={question} />
        <Countdown testId="countdown" state={countdown} />
      </div>
      <h2 data-testid="question-text" className={styles.questionText}>
        {question.text}
      </h2>
      <OptionTiles>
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
