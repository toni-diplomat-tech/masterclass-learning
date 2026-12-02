import { Countdown } from "@/components/countdown";
import type { CountdownState } from "@/lib/countdown";
import type { QuestionStarted } from "@/lib/live-masterclass";
import styles from "./question-meta.module.scss";

/**
 * The phone's compact meta row for a running or revealed Question, pinned above it: a progress bar with a
 * segment per Question in the Session, then the Workshop title over "n/N" and the Difficulty tag, with the
 * countdown on the right. (The projector keeps its chips.)
 */
export function QuestionMeta({
  question,
  countdown,
}: {
  question: Pick<QuestionStarted, "workshopTitle" | "number" | "questionCount" | "difficulty">;
  countdown: CountdownState;
}) {
  const { workshopTitle, number, questionCount, difficulty } = question;
  return (
    <div className={styles.meta}>
      <div
        role="progressbar"
        aria-label={`Question ${number} of ${questionCount}`}
        aria-valuemin={1}
        aria-valuemax={questionCount}
        aria-valuenow={number}
        className={styles.progress}
      >
        {Array.from({ length: questionCount }, (_, index) => (
          <span key={index} data-done={index < number} className={styles.segment} />
        ))}
      </div>
      <div className={styles.row}>
        <div className={styles.text}>
          <p className={styles.workshop}>{workshopTitle}</p>
          <p className={styles.subline}>
            <span className={styles.step}>
              {number}/{questionCount}
            </span>
            <span data-difficulty={difficulty} className={styles.difficulty}>
              {difficulty}
            </span>
          </p>
        </div>
        <Countdown testId="countdown" state={countdown} />
      </div>
    </div>
  );
}
