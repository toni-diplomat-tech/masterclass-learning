"use client";

import { useActionState } from "react";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { FormFeedback } from "@/components/form-feedback";
import { IDLE } from "@/lib/form-feedback";
import { createMasterclassAction, type CreateMasterclassState } from "./actions";
import styles from "./host.module.scss";

const initialState: CreateMasterclassState = IDLE;

export function CreateMasterclassForm({ courses }: { courses: { id: number; title: string }[] }) {
  const [state, formAction, pending] = useActionState(createMasterclassAction, initialState);

  return (
    <form action={formAction} className={styles.inlineForm}>
      <div className={styles.fields}>
        <Field label="Name" className={styles.field}>
          {(control) => (
            <input {...control} name="name" defaultValue={state.name} key={state.name} required maxLength={200} placeholder="Dev team 2026" />
          )}
        </Field>
        <Field label="Course" className={styles.field}>
          {(control) => (
            <select {...control} name="courseId" required>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Button type="submit" loading={pending}>
          {pending ? "Creating…" : "Create Masterclass"}
        </Button>
      </div>
      <FormFeedback
        state={state}
        describe={(name) => `Created "${name}" as a Draft. Open it from its projector view when the meeting starts.`}
        testIds={{ refused: "create-masterclass-problems", failed: "create-masterclass-error" }}
      />
    </form>
  );
}
