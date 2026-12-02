import { OptionTile, OptionTiles } from "@/components/option-tile";
import { Hint } from "@/components/text";
import type { QuestionRevealed } from "@/lib/live-masterclass";
import { QuestionChips } from "./question-chips";
import styles from "./quiz.module.scss";

/**
 * A revealed Question on the projector: its chips on top, then its text and options with the correct one
 * marked and how many chose each, how many answered or were Timed out, and what comes next. The phone has its own.
 */
export function RevealedQuestion({ revealed }: { revealed: QuestionRevealed }) {
  return (
    <section data-testid="revealed" className={styles.question}>
      <QuestionChips question={revealed} />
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
