"use client";

import { useActionState } from "react";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { FormFeedback } from "@/components/form-feedback";
import type { ImportOutcome } from "@/lib/courses";
import { IDLE } from "@/lib/form-feedback";
import { importCourseFile, type ImportState } from "./actions";
import styles from "./host.module.scss";

const initialState: ImportState = IDLE;

export function ImportForm() {
  const [state, formAction, pending] = useActionState(importCourseFile, initialState);

  return (
    <form action={formAction} className={styles.inlineForm}>
      <div className={styles.fields}>
        <Field label="Course import file" className={styles.field}>
          {(control) => <input {...control} name="file" type="file" accept=".json,application/json" required />}
        </Field>
        <Button type="submit" variant="secondary" loading={pending}>
          {pending ? "Importing…" : "Import"}
        </Button>
      </div>
      <FormFeedback
        state={state}
        refusedLead="The import file was rejected; nothing was changed:"
        describe={describeImport}
        testIds={{ done: "import-outcome", refused: "import-problems", failed: "import-error" }}
      />
    </form>
  );
}

function describeImport(outcome: ImportOutcome): string {
  return (
    `Imported ${outcome.courseTitle}: ${outcome.workshops} Workshops, ${outcome.lessons} Lessons, ${outcome.questions} Questions ` +
    `(${outcome.questionsAdded} added, ${outcome.questionsUpdated} updated, ${outcome.questionsRetired} retired).`
  );
}
