import { OptionTile, OptionTiles } from "@/components/option-tile";
import { Hint } from "@/components/text";
import type { QuestionRevealed } from "@/lib/live-masterclass";
import { QuestionChips } from "./question-chips";
import styles from "./quiz.module.scss";

/**
 * A revealed Question on the projector: its chips on top, then its text, options and counts
 * (`RevealedQuestionOptions`). The phone pins its own meta row instead.
 */
export function RevealedQuestion({ revealed }: { revealed: QuestionRevealed }) {
  return (
    <section data-testid="revealed" className={styles.question}>
      <QuestionChips question={revealed} />
      <RevealedQuestionOptions revealed={revealed} />
    </section>
  );
}

/**
 * A revealed Question's text and options, on the projector or a phone (the surface its Page declares): the
 * correct option marked, the phone's own wrong pick (`chosen`) kept selected, how many chose each option, and
 * how many answered or were Timed out.
 */
export function RevealedQuestionOptions({ revealed, chosen = null }: { revealed: QuestionRevealed; chosen?: number | null }) {
  return (
    <>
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
    </>
  );
}
