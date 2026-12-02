"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { FormFeedback } from "@/components/form-feedback";
import { IDLE } from "@/lib/form-feedback";
import { login, type LoginState } from "../actions";
import styles from "./login.module.scss";

const initialState: LoginState = IDLE;

/**
 * The password and Log in. A wrong password is the field's error, with the field emptied (React resets the
 * form after its action) and focused again; any other failure is a notice. `next` goes along as a hidden field.
 */
export function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(login, initialState);
  const wrongPassword = state.kind === "wrong-password";
  const password = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.kind === "wrong-password") password.current?.focus();
  }, [state]);

  return (
    <form action={formAction} className={styles.form}>
      <input type="hidden" name="next" value={next} />
      <Field label="Password" error={wrongPassword ? "Wrong password." : undefined}>
        {(control) => (
          <input
            {...control}
            ref={password}
            name="password"
            type="password"
            autoComplete="current-password"
            required
            autoFocus
            disabled={pending}
          />
        )}
      </Field>
      <FormFeedback state={wrongPassword ? IDLE : state} testIds={{ failed: "login-error" }} />
      <Button type="submit" block loading={pending}>
        {pending ? "Logging in…" : "Log in"}
      </Button>
    </form>
  );
}
