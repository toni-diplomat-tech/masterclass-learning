import { Countdown } from "@/components/countdown";
import { DifficultyTag } from "@/components/difficulty-tag";
import { SegmentedProgress } from "@/components/segmented-progress";
import type { CountdownState } from "@/lib/countdown";
import type { QuestionPlace } from "@/lib/live-masterclass";
import styles from "./question-meta.module.scss";

/**
 * The phone's compact meta row for a running or revealed Question, pinned above it: a progress bar with a
 * segment per Question in the Session, then the Workshop title over "n/N" and the Difficulty tag, with the
 * countdown on the right while the Question runs, or once it is revealed the Participant's `points` in this
 * Session (none until their score is known). (The projector keeps its chips.)
 */
export function QuestionMeta({
  question,
  countdown,
  points,
}: {
  question: QuestionPlace;
  countdown?: CountdownState;
  points?: number | null;
}) {
  const { workshopTitle, number, questionCount, difficulty } = question;
  return (
    <div className={styles.meta}>
      <SegmentedProgress value={number} max={questionCount} label={`Question ${number} of ${questionCount}`} />
      <div className={styles.row}>
        <div className={styles.text}>
          <p className={styles.workshop}>{workshopTitle}</p>
          <p className={styles.subline}>
            <span className={styles.step}>
              {number}/{questionCount}
            </span>
            <DifficultyTag difficulty={difficulty} />
          </p>
        </div>
        {countdown && <Countdown testId="countdown" state={countdown} />}
        {typeof points === "number" && (
          <p data-testid="session-points" className={styles.points}>
            {points} pts
          </p>
        )}
      </div>
    </div>
  );
}
