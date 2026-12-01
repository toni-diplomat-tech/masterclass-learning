"use client";

import { useActionState } from "react";
import { closeMasterclassAction, type MasterclassActionState } from "@/app/host/actions";
import { Button } from "@/components/button";
import { FormFeedback } from "@/components/form-feedback";
import { IDLE } from "@/lib/form-feedback";
import styles from "./projector.module.scss";

const initialState: MasterclassActionState = IDLE;

/** The Host's Close Masterclass button on the projector, for when the meeting ends. Asks first: closing is final. */
export function CloseMasterclassForm({ masterclassId }: { masterclassId: number }) {
  const [state, formAction, pending] = useActionState(closeMasterclassAction.bind(null, masterclassId), initialState);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm("Close the Masterclass? Nobody can join or play a Session after this.")) event.preventDefault();
      }}
      className={styles.closeForm}
    >
      <Button type="submit" variant="danger" loading={pending} data-testid="close-masterclass">
        {pending ? "Closing…" : "Close Masterclass"}
      </Button>
      <FormFeedback state={state} testIds={{ refused: "close-masterclass-problems" }} />
    </form>
  );
}
