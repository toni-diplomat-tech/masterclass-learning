"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { IDLE, type ActionState, type FeedbackNotice } from "@/lib/form-feedback";
import type { Confirmation } from "@/lib/host-confirmations";
import { Button } from "./button";
import type { IconName } from "./icon";
import { FormFeedback } from "./form-feedback";
import styles from "./confirm-action.module.scss";

/**
 * A destructive Host action behind a danger button (with an optional `icon`: `power` to close, `trash` to
 * delete) that asks first, in a sheet: frosted on the projector, a plain card on the console. The sheet is a
 * native modal `<dialog>` rendered in place, never a portal, so it sits in the top layer above scrolling
 * tables and still inherits its surface and theme. Its confirm button is the only filled danger button. Cancel has focus and Esc cancels; a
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
  icon,
  triggerAriaLabel,
  triggerTestId,
  feedbackTestIds,
  disabled = false,
  disabledReason,
}: {
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  confirmation: Confirmation;
  label: string;
  confirmLabel?: string;
  /** The confirm button's label while the action runs ("Closing…"). */
  pendingLabel: string;
  /** An Icon before the trigger's label. */
  icon?: IconName;
  triggerAriaLabel?: string;
  triggerTestId?: string;
  feedbackTestIds?: Partial<Record<FeedbackNotice["kind"], string>>;
  /** The trigger can't be pressed now (e.g. Close Masterclass while a Session runs); `disabledReason` says why on hover. */
  disabled?: boolean;
  disabledReason?: string;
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
        icon={icon}
        aria-label={triggerAriaLabel}
        aria-haspopup="dialog"
        data-testid={triggerTestId}
        disabled={disabled}
        title={disabled ? disabledReason : undefined}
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
            <Button type="submit" variant="danger-confirm" loading={pending}>
              {pending ? pendingLabel : confirmLabel}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
