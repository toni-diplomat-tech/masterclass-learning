import type { ReactNode } from "react";
import { OptionTile, OptionTiles } from "@/components/option-tile";
import type { QuestionRevealed, QuestionStarted } from "@/lib/live-masterclass";
import styles from "./phone-question.module.scss";

/**
 * A running Question on the phone, under its pinned meta row: its text and options. The options are buttons
 * until `locked`: the live Masterclass module alone decides that (an Answer given, joined too late, or time up
 * on the server's clock). `chosen` marks the option picked, with a lock once `answerLocked` (the server has
 * the Answer); `footer` (why an Answer was refused) goes under them.
 */
export function PhoneQuestion({
  question,
  chosen,
  locked,
  answerLocked,
  onChoose,
  footer,
}: {
  question: QuestionStarted;
  chosen: number | null;
  locked: boolean;
  answerLocked: boolean;
  onChoose: (position: number) => void;
  footer?: ReactNode;
}) {
  return (
    <section data-testid="question" className={styles.question}>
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
            lockedIn={answerLocked && chosen === option.position}
            onChoose={() => onChoose(option.position)}
          >
            {option.text}
          </OptionTile>
        ))}
      </OptionTiles>
      {footer && <div className={styles.footer}>{footer}</div>}
    </section>
  );
}

/**
 * A revealed Question on the phone, under its pinned meta row: its text and options, the correct one green and
 * the Participant's own wrong pick (`chosen`) still selected. The colours tell the result; `result` says it for
 * screen readers only.
 */
export function PhoneRevealedQuestion({
  revealed,
  chosen,
  result,
}: {
  revealed: QuestionRevealed;
  chosen: number | null;
  result: string;
}) {
  return (
    <section data-testid="revealed" className={styles.question}>
      <p data-testid="my-result" className={styles.srOnly}>
        {result}
      </p>
      <h2 className={styles.questionText}>{revealed.text}</h2>
      <OptionTiles>
        {revealed.options.map((option) => {
          const correct = option.position === revealed.correctOption;
          return (
            <OptionTile
              key={option.position}
              testId="revealed-option"
              correct={correct}
              position={option.position}
              state={correct ? "correct" : option.position === chosen ? "selected" : "wrong"}
            >
              {option.text}
            </OptionTile>
          );
        })}
      </OptionTiles>
    </section>
  );
}
