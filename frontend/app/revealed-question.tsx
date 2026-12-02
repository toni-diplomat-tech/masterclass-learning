import type { ReactNode } from "react";
import { OptionTile, OptionTiles } from "@/components/option-tile";
import { Hint } from "@/components/text";
import type { QuestionRevealed } from "@/lib/live-masterclass";
import { QuestionChips } from "./question-chips";
import styles from "./quiz.module.scss";

/**
 * A revealed Question on the projector or a phone (the surface its Page declares): the correct option marked, how many chose
 * each option, and how many answered or were Timed out. `children` go on top (the phone's own result).
 * `chips={false}` leaves out the meta chips: the phone pins its own meta row above the Question.
 */
export function RevealedQuestion({
  revealed,
  chips = true,
  children,
}: {
  revealed: QuestionRevealed;
  chips?: boolean;
  children?: ReactNode;
}) {
  return (
    <section data-testid="revealed" className={styles.question}>
      {chips && <QuestionChips question={revealed} />}
      {children}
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
              state={correct ? "correct" : "wrong"}
              count={option.answers}
            >
              {option.text}
            </OptionTile>
          );
        })}
      </OptionTiles>
      <Hint>
        {revealed.answered} answered · {revealed.timedOut} timed out
      </Hint>
      <Hint>{revealed.lastQuestion ? "That was the last Question." : "The next Question starts in a moment…"}</Hint>
    </section>
  );
}
