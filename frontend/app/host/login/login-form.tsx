"use client";

import { useActionState } from "react";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { FormFeedback } from "@/components/form-feedback";
import { IDLE } from "@/lib/form-feedback";
import { login, type LoginState } from "../actions";
import styles from "./login.module.scss";

const initialState: LoginState = IDLE;

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);

  return (
    <form action={formAction} className={styles.form}>
      <Field label="Password">
        {(control) => <input {...control} name="password" type="password" autoComplete="current-password" required autoFocus />}
      </Field>
      <FormFeedback state={state} testIds={{ failed: "login-error" }} />
      <Button type="submit" size="lg" block loading={pending}>
        {pending ? "Logging in…" : "Log in"}
      </Button>
    </form>
  );
}
