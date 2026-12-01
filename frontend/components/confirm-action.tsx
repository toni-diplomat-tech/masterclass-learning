"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { IDLE, type ActionState, type FeedbackNotice } from "@/lib/form-feedback";
import type { Confirmation } from "@/lib/host-confirmations";
import { Button } from "./button";
import { FormFeedback } from "./form-feedback";
import styles from "./confirm-action.module.scss";

/**
 * A destructive Host action behind a danger button that asks first, in a frosted sheet (a native modal
 * `<dialog>`, so it sits in the top layer above scrolling tables). Cancel has focus and Esc cancels; a
 * click on the backdrop doesn't (a clicker misfire on a projector mustn't confirm or dismiss). The sheet
 * runs `action` (a bound server action) and stays open on a refusal or failure to show it; once done it
 * closes and the page shows the change. Focus goes back to the trigger.
 */
export function ConfirmAction({
  action,
  confirmation,
  label,
  confirmLabel = label,
  pendingLabel,
  triggerAriaLabel,
  triggerTestId,
  feedbackTestIds,
}: {
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  confirmation: Confirmation;
  label: string;
  confirmLabel?: string;
  /** The confirm button's label while the action runs ("Closing…"). */
  pendingLabel: string;
  triggerAriaLabel?: string;
  triggerTestId?: string;
  feedbackTestIds?: Partial<Record<FeedbackNotice["kind"], string>>;
}) {
  const [state, formAction, pending] = useActionState(action, IDLE);
  // The state when the sheet last opened: an older refusal isn't shown again on reopening.
  const [openedWith, setOpenedWith] = useState<ActionState>(state);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const id = useId();

  useEffect(() => {
    if (state.kind === "done") dialog.current?.close();
  }, [state]);

  return (
    <>
      <Button
        variant="danger"
        aria-label={triggerAriaLabel}
        aria-haspopup="dialog"
        data-testid={triggerTestId}
        onClick={(event) => {
          trigger.current = event.currentTarget;
          setOpenedWith(state);
          dialog.current?.showModal();
        }}
      >
        {label}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-question`}
        aria-describedby={`${id}-consequence`}
        className={styles.sheet}
        onCancel={(event) => {
          if (pending) event.preventDefault(); // Esc can't abandon an action already on its way.
        }}
        onClose={() => {
          if (trigger.current?.isConnected) trigger.current.focus();
        }}
      >
        <form action={formAction} className={styles.form}>
          <h2 id={`${id}-question`} className={styles.question}>
            {confirmation.question}
          </h2>
          <p id={`${id}-consequence`} className={styles.consequence}>
            {confirmation.consequence}
          </p>
          <FormFeedback state={state === openedWith ? IDLE : state} testIds={feedbackTestIds} />
          <div className={styles.actions}>
            <Button variant="secondary" autoFocus disabled={pending} onClick={() => dialog.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={pending}>
              {pending ? pendingLabel : confirmLabel}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
