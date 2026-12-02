"use client";

import { useState } from "react";
import { feedbackNotices, type ActionState, type FeedbackNotice, type FeedbackOptions } from "@/lib/form-feedback";
import { Button } from "./button";
import { Notice } from "./notice";
import styles from "./form-feedback.module.scss";

/**
 * What a form says after its action, in one way for every form: refused problems as an alert list (with an
 * optional lead line, which may carry their count; `numbered` numbers many and offers "Copy all"), a failure
 * as an alert, a described outcome as an inline status; nothing otherwise. `testIds` keeps each form's
 * existing test hooks per kind.
 */
export function FormFeedback<Outcome>({
  state,
  testIds,
  ...options
}: FeedbackOptions<Outcome> & { state: ActionState<Outcome>; testIds?: Partial<Record<FeedbackNotice["kind"], string>> }) {
  return feedbackNotices(state, options).map((notice) =>
    notice.kind === "refused" ? (
      <Notice key={notice.kind} tone={notice.tone} role={notice.role} data-testid={testIds?.[notice.kind]}>
        {notice.copyAll ? (
          <div className={styles.leadRow}>
            {notice.lead && <p className={styles.lead}>{notice.lead}</p>}
            <CopyAll {...notice.copyAll} />
          </div>
        ) : (
          notice.lead && <p className={styles.lead}>{notice.lead}</p>
        )}
        {notice.numbered ? (
          <ol className={styles.numbered}>
            {notice.problems.map((problem, index) => (
              <li key={index}>{problem}</li>
            ))}
          </ol>
        ) : (
          <ul className={styles.problems}>
            {notice.problems.map((problem, index) => (
              <li key={index}>{problem}</li>
            ))}
          </ul>
        )}
      </Notice>
    ) : (
      <Notice key={notice.kind} tone={notice.tone} role={notice.role} data-testid={testIds?.[notice.kind]}>
        {notice.text}
      </Notice>
    ),
  );
}

// Copies every problem, one per line, and says so; a browser without the clipboard keeps the button as it was.
function CopyAll({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
      icon={copied ? "check" : "copy"}
      onClick={() => {
        navigator.clipboard?.writeText(text).then(
          () => setCopied(true),
          () => undefined,
        );
      }}
    >
      {copied ? "Copied" : label}
    </Button>
  );
}
