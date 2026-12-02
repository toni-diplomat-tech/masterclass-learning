"use client";

import { createContext, use, useActionState, useMemo, type ReactNode } from "react";
import { openMasterclassAction, type MasterclassActionState } from "@/app/host/actions";
import { Button } from "@/components/button";
import { FormFeedback } from "@/components/form-feedback";
import { IDLE } from "@/lib/form-feedback";

type OpenAction = { state: MasterclassActionState; formAction: () => void; pending: boolean };

const OpenContext = createContext<OpenAction | null>(null);

function useOpenAction(): OpenAction {
  const action = use(OpenContext);
  if (!action) throw new Error("Open Masterclass is used outside OpenMasterclass.");
  return action;
}

/**
 * Open Masterclass on a Draft's page: the button sits in the header's actions, and what it says (only one
 * Masterclass can be Open at a time, so a refusal names the one to close first) sits under the header, the
 * page's full width. Once open, the page shows the Join code.
 */
export function OpenMasterclass({ masterclassId, children }: { masterclassId: number; children: ReactNode }) {
  const [state, formAction, pending] = useActionState(openMasterclassAction.bind(null, masterclassId), IDLE);
  const action = useMemo(() => ({ state, formAction, pending }), [state, formAction, pending]);
  return <OpenContext value={action}>{children}</OpenContext>;
}

/** The Open Masterclass button, in the page header's actions. */
export function OpenMasterclassButton() {
  const { formAction, pending } = useOpenAction();
  return (
    <form action={formAction}>
      <Button type="submit" icon="play" loading={pending} data-testid="open-masterclass">
        {pending ? "Opening…" : "Open Masterclass"}
      </Button>
    </form>
  );
}

/** Why the Masterclass did not open, under the page header; nothing otherwise. */
export function OpenMasterclassFeedback() {
  const { state } = useOpenAction();
  return <FormFeedback state={state} testIds={{ refused: "open-masterclass-problems" }} />;
}
