"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { Button } from "@/components/button";
import { Drawer } from "@/components/drawer";
import { Field } from "@/components/field";
import { FormFeedback } from "@/components/form-feedback";
import { Hint } from "@/components/text";
import { IDLE } from "@/lib/form-feedback";
import { createMasterclassAction, type CreateMasterclassState } from "@/app/host/actions";
import styles from "./masterclasses.module.scss";

/** A Course to create a Masterclass for. */
export type CourseChoice = { id: number; title: string };

const initialState: CreateMasterclassState = IDLE;

/**
 * The New Masterclass button (the view's one filled red button) and its drawer: Name and Course. Created, the
 * new Masterclass's Overview opens; refused, the problems show and the Name stays. With no Course yet, the
 * drawer points to the Courses page. Each opening starts a fresh form.
 */
export function NewMasterclass({ courses }: { courses: CourseChoice[] }) {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(0);

  return (
    <>
      <Button
        icon="plus"
        aria-haspopup="dialog"
        onClick={() => {
          setOpened((count) => count + 1);
          setOpen(true);
        }}
      >
        New Masterclass
      </Button>
      {courses.length === 0 ? (
        <Drawer
          title="New Masterclass"
          open={open}
          onClose={() => setOpen(false)}
          footer={
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          }
        >
          <div className={styles.form}>
            <p>A Masterclass teaches one Course, and there is none yet.</p>
            <Hint>
              <Link href="/host/courses">Import a Course</Link> on the Courses page first.
            </Hint>
          </div>
        </Drawer>
      ) : (
        <NewMasterclassDrawer key={opened} courses={courses} open={open} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function NewMasterclassDrawer({ courses, open, onClose }: { courses: CourseChoice[]; open: boolean; onClose: () => void }) {
  const [state, formAction, pending] = useActionState(createMasterclassAction, initialState);
  const formId = useId();

  return (
    <Drawer
      title="New Masterclass"
      open={open}
      onClose={onClose}
      busy={pending}
      footer={
        <>
          <Button variant="secondary" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={pending}>
            {pending ? "Creating…" : "Create Masterclass"}
          </Button>
        </>
      }
    >
      <form id={formId} action={formAction} className={styles.form}>
        <Field label="Name" hint="Who you teach, e.g. a team and a year.">
          {(control) => (
            <input
              {...control}
              name="name"
              defaultValue={state.name}
              key={`name-${state.name ?? ""}`}
              required
              maxLength={200}
              placeholder="Dev team 2026"
              autoComplete="off"
            />
          )}
        </Field>
        <Field label="Course">
          {(control) => (
            <select {...control} name="courseId" required defaultValue={state.courseId} key={`course-${state.courseId ?? ""}`}>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          )}
        </Field>
        <FormFeedback state={state} testIds={{ refused: "create-masterclass-problems", failed: "create-masterclass-error" }} />
      </form>
    </Drawer>
  );
}
