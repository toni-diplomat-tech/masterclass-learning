"use client";

import { useActionState } from "react";
import { openMasterclassAction, type MasterclassActionState } from "@/app/host/actions";
import { Button } from "@/components/button";
import { FormFeedback } from "@/components/form-feedback";
import { Hint } from "@/components/text";
import { IDLE } from "@/lib/form-feedback";
import styles from "./projector.module.scss";

const initialState: MasterclassActionState = IDLE;

/**
 * The Host's Open Masterclass button on the projector of a Draft, for when the meeting starts. Only one
 * Masterclass can be Open at a time, so it may say which Masterclass to close first.
 */
export function OpenMasterclassForm({ masterclassId }: { masterclassId: number }) {
  const [state, formAction, pending] = useActionState(openMasterclassAction.bind(null, masterclassId), initialState);

  return (
    <form action={formAction} className={styles.openForm}>
      <Hint>Open the Masterclass when the meeting starts. Participants can then join with its Join code.</Hint>
      <Button type="submit" size="lg" loading={pending} data-testid="open-masterclass">
        {pending ? "Opening…" : "Open Masterclass"}
      </Button>
      <FormFeedback state={state} testIds={{ refused: "open-masterclass-problems" }} />
    </form>
  );
}
