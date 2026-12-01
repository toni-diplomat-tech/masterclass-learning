"use client";

import { useActionState } from "react";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { Field } from "@/components/field";
import { FormFeedback } from "@/components/form-feedback";
import { join, type JoinState } from "./actions";
import styles from "./participant.module.scss";

/** The Join code form; a QR code link fills in the code (`/?code=123456`). */
export function JoinForm({ code }: { code?: string }) {
  const [state, formAction, pending] = useActionState(join, { kind: "idle", joinCode: code } satisfies JoinState);

  return (
    <Card>
      <form action={formAction} className={styles.form}>
        <Field label="Join code" variant="hero">
          {(control) => (
            <input
              {...control}
              name="joinCode"
              defaultValue={state.joinCode}
              key={state.joinCode}
              inputMode="numeric"
              autoComplete="off"
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="123456"
              required
              autoFocus
            />
          )}
        </Field>
        <FormFeedback state={state} testIds={{ failed: "join-error" }} />
        <Button type="submit" size="lg" block loading={pending}>
          {pending ? "Joining…" : "Join"}
        </Button>
      </form>
    </Card>
  );
}
