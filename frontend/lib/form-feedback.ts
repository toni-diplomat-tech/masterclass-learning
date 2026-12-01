// What a form says after its action, as plain data: FormFeedback renders it, so the rules are testable here.

/**
 * Where a form's action got to: not run yet, done (with what came of it, if the page doesn't show it),
 * refused by the backend (its problems), or failed for any other reason (an error to try again on).
 */
export type ActionState<Outcome = never> =
  | { kind: "idle" }
  | { kind: "done"; outcome?: Outcome }
  | { kind: "refused"; problems: string[] }
  | { kind: "failed"; error: string };

export const IDLE = { kind: "idle" } as const satisfies ActionState;

/**
 * One Notice to show: problems as a list (with an optional lead line), an error, or an outcome. Errors are
 * alerts; an outcome is a polite status, since the Host stays on the page.
 */
export type FeedbackNotice =
  | { kind: "refused"; tone: "error"; role: "alert"; lead?: string; problems: string[] }
  | { kind: "failed"; tone: "error"; role: "alert"; text: string }
  | { kind: "done"; tone: "success"; role: "status"; text: string };

export type FeedbackOptions<Outcome> = {
  /** A line above the problems (e.g. that nothing was changed). */
  refusedLead?: string;
  /** Words for the outcome; without it, or without an outcome, being done says nothing (the page shows it). */
  describe?: (outcome: Outcome) => string;
};

/** The Notices a form shows for its action's state: none while idle or quietly done, else exactly one. */
export function feedbackNotices<Outcome>(state: ActionState<Outcome>, options: FeedbackOptions<Outcome> = {}): FeedbackNotice[] {
  switch (state.kind) {
    case "idle":
      return [];
    case "done":
      return state.outcome !== undefined && options.describe
        ? [{ kind: "done", tone: "success", role: "status", text: options.describe(state.outcome) }]
        : [];
    case "refused":
      return state.problems.length > 0
        ? [{ kind: "refused", tone: "error", role: "alert", lead: options.refusedLead, problems: state.problems }]
        : [];
    case "failed":
      return [{ kind: "failed", tone: "error", role: "alert", text: state.error }];
  }
}
