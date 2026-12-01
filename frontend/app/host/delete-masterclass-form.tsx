"use client";

import { useActionState } from "react";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { ProblemsNotice } from "@/components/problems-notice";
import { deleteMasterclassAction, type MasterclassActionState } from "./actions";
import styles from "./host.module.scss";

const initialState: MasterclassActionState = {};

/**
 * The Host's Delete button on a Draft or Closed Masterclass in the back office. Asks first: deleting is
 * final, and for a Closed one it also deletes its Results and every Participant's Recap.
 */
export function DeleteMasterclassForm({
  masterclassId,
  masterclassName,
  hasResults,
}: {
  masterclassId: number;
  masterclassName: string;
  hasResults: boolean;
}) {
  const [state, formAction, pending] = useActionState(deleteMasterclassAction.bind(null, masterclassId), initialState);
  const warning = hasResults
    ? `Delete "${masterclassName}"? Its Results and every Participant's Recap are deleted too. This can't be undone.`
    : `Delete "${masterclassName}"? This can't be undone.`;

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(warning)) event.preventDefault();
      }}
      className={styles.rowForm}
    >
      <Button type="submit" variant="danger" loading={pending} data-testid="delete-masterclass" aria-label={`Delete ${masterclassName}`}>
        {pending ? "Deleting…" : "Delete"}
      </Button>
      <ProblemsNotice problems={state.problems} data-testid="delete-masterclass-problems" />
      {state.error && (
        <Notice tone="error" role="alert">
          {state.error}
        </Notice>
      )}
    </form>
  );
}
