import { feedbackNotices, type ActionState, type FeedbackNotice, type FeedbackOptions } from "@/lib/form-feedback";
import { Notice } from "./notice";
import styles from "./form-feedback.module.scss";

/**
 * What a form says after its action, in one way for every form: refused problems as an alert list (with an
 * optional lead line), a failure as an alert, a described outcome as an inline status; nothing otherwise.
 * `testIds` keeps each form's existing test hooks per kind.
 */
export function FormFeedback<Outcome>({
  state,
  testIds,
  ...options
}: FeedbackOptions<Outcome> & { state: ActionState<Outcome>; testIds?: Partial<Record<FeedbackNotice["kind"], string>> }) {
  return feedbackNotices(state, options).map((notice) => (
    <Notice key={notice.kind} tone={notice.tone} role={notice.role} data-testid={testIds?.[notice.kind]}>
      {notice.kind === "refused" ? (
        <>
          {notice.lead && <p>{notice.lead}</p>}
          <ul className={styles.problems}>
            {notice.problems.map((problem, index) => (
              <li key={index}>{problem}</li>
            ))}
          </ul>
        </>
      ) : (
        notice.text
      )}
    </Notice>
  ));
}
