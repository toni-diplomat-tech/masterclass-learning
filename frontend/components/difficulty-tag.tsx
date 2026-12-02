import type { Difficulty } from "@/lib/domain";
import styles from "./difficulty-tag.module.scss";

/** A Question's Difficulty as a small pill: Easy quiet, Medium a step up, Hard red. */
export function DifficultyTag({ difficulty }: { difficulty: Difficulty }) {
  return (
    <span data-difficulty={difficulty} className={styles.tag}>
      {difficulty}
    </span>
  );
}
