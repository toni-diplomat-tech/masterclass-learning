"use client";

import type { ReactNode } from "react";
import { Countdown } from "@/components/countdown";
import { OptionTile, OptionTiles } from "@/components/option-tile";
import { useCountdown } from "@/lib/countdown";
import type { QuestionStarted } from "@/lib/live-masterclass";
import { QuestionChips } from "./question-chips";
import styles from "./quiz.module.scss";

/**
 * A running Question on the projector: its chips and a countdown on the server's clock (`serverNow`) on
 * top, then its text and options, with `footer` (the answer count) under them. The phone has its own.
 */
export function LiveQuestion({
  question,
  serverNow,
  footer,
}: {
  question: QuestionStarted;
  serverNow: () => number;
  footer?: ReactNode;
}) {
  const countdown = useCountdown(question, serverNow);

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
          <OptionTile key={option.position} testId="option" position={option.position} state="idle">
            {option.text}
          </OptionTile>
        ))}
      </OptionTiles>
      {footer && <div className={styles.footer}>{footer}</div>}
    </section>
  );
}
