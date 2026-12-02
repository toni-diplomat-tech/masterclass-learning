"use client";

import { useActionState } from "react";
import { openMasterclassAction, type MasterclassActionState } from "@/app/host/actions";
import { Button } from "@/components/button";
import { FormFeedback } from "@/components/form-feedback";
import { IDLE } from "@/lib/form-feedback";
import styles from "./masterclass-page.module.scss";

const initialState: MasterclassActionState = IDLE;

/**
 * Open Masterclass in a Draft's page header. Only one Masterclass can be Open at a time, so a refusal names
 * the one to close first, under the button. Once open, the page shows the Join code.
 */
export function OpenMasterclassAction({ masterclassId }: { masterclassId: number }) {
  const [state, formAction, pending] = useActionState(openMasterclassAction.bind(null, masterclassId), initialState);

  return (
    <form action={formAction} className={styles.openForm}>
      <Button type="submit" icon="play" loading={pending} data-testid="open-masterclass">
        {pending ? "Opening…" : "Open Masterclass"}
      </Button>
      <FormFeedback state={state} testIds={{ refused: "open-masterclass-problems" }} />
    </form>
  );
}
