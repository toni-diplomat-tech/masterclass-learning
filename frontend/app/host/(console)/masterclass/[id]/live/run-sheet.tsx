import type { ReactNode } from "react";
import { workshopLabel } from "@/lib/format";
import { OVERVIEW_STEP_LABELS, type OverviewStep } from "@/lib/masterclass-page";
import { StepMark } from "../step-mark";
import styles from "./live.module.scss";

/** A Workshop of the Masterclass, as the run sheet lists it. */
export type RunSheetWorkshop = { id: number; number: number; title: string };

/**
 * The Live tab's run sheet: the Course's Workshops in order, each with its step mark and its state in words
 * (`runningState` for the running one, e.g. "Question 2 of 5"). The Next Workshop's row holds `nextAction` (the
 * Start button) at its end and `nextUnfold` (the Difficulty mix) under it. Only from `lg`; phones leave it out.
 */
export function RunSheet({
  steps,
  runningState,
  nextAction,
  nextUnfold,
}: {
  steps: { workshop: RunSheetWorkshop; step: OverviewStep }[];
  runningState?: string;
  nextAction?: ReactNode;
  nextUnfold?: ReactNode;
}) {
  return (
    <aside aria-labelledby="run-sheet" className={styles.runSheet}>
      <h2 id="run-sheet" className={styles.runSheetTitle}>
        Workshops
      </h2>
      {steps.length === 0 ? (
        <p className={styles.runSheetEmpty}>This Course has no Workshops to run a Session for.</p>
      ) : (
        <ol data-testid="workshop-progress" className={styles.rows}>
          {steps.map(({ workshop, step }) => (
            <li key={workshop.id} data-step={step} className={styles.row}>
              <StepMark step={step} number={workshop.number} />
              <span className={styles.rowText}>
                <span className={styles.rowTitle}>{workshopLabel(workshop.number, workshop.title)}</span>
                <span className={styles.rowState}>{step === "running" && runningState ? runningState : OVERVIEW_STEP_LABELS[step]}</span>
              </span>
              {step === "next" && nextAction && <span className={styles.rowAction}>{nextAction}</span>}
              {step === "next" && nextUnfold && <div className={styles.rowUnfold}>{nextUnfold}</div>}
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
