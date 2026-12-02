"use client";

import Link from "next/link";
import { createContext, use, useState, useTransition, type ReactNode } from "react";
import { Button, buttonClass } from "@/components/button";
import { Drawer } from "@/components/drawer";
import { FileField } from "@/components/file-field";
import { FormFeedback } from "@/components/form-feedback";
import { StatTile, StatTiles } from "@/components/stat-tiles";
import { importCourseFile, type ImportState } from "@/app/host/actions";
import { countOf } from "@/lib/course-figures";
import type { ImportOutcome } from "@/lib/courses";
import { IDLE } from "@/lib/form-feedback";
import {
  IMPORT_NO_CLEAR_ANSWER,
  importButtonLabel,
  importPreview,
  refuseImportFile,
  type PreviewCourse,
  type PreviewMasterclass,
} from "@/lib/import-preview";
import { ImportPreviewPanel } from "./import-preview-panel";
import styles from "./import-course.module.scss";

/** The chosen file and its text: undefined while the browser reads it, null when it could not. */
type Chosen = { file: File; text: string | null | undefined };

// Opens the drawer (`setOpen`); the page's Import Course buttons reach it through context.
const OpenImport = createContext<((open: true) => void) | null>(null);

/** Import Course: the filled button that opens the drawer of the `ImportCourse` around it. */
export function ImportCourseButton() {
  const open = use(OpenImport);
  return (
    <Button icon="upload" onClick={() => open?.(true)}>
      Import Course
    </Button>
  );
}

/**
 * Import Course: the drawer, opened by any `ImportCourseButton` in `children`. It stays put while the page
 * renders again, so the result stays on screen when the button moves (the empty state's goes to the header
 * once the first Course is in). Choose a file (refused in the browser when it is not .json or over
 * 5 MB), see what it will do, send it, and see what it did. The file lives here, in state: a refusal lets it go
 * (it has to be fixed on disk), a failure keeps it for another try. `openedFrom` is the Course whose page holds
 * the button.
 */
export function ImportCourse({
  courses,
  masterclasses,
  openedFrom,
  children,
}: {
  courses: PreviewCourse[];
  masterclasses: PreviewMasterclass[];
  openedFrom?: { id: number; title: string };
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [reply, setReply] = useState<ImportState>(IDLE);
  const [pending, startTransition] = useTransition();

  function startOver() {
    setChosen(null);
    setFileError(null);
    setReply(IDLE);
  }

  function close() {
    if (pending) return;
    setOpen(false);
    startOver();
  }

  function choose(file: File) {
    setReply(IDLE);
    const refusal = refuseImportFile(file);
    setFileError(refusal);
    if (refusal) {
      setChosen(null);
      return;
    }
    setChosen({ file, text: undefined });
    const read = (text: string | null) => setChosen((current) => (current?.file === file ? { file, text } : current));
    file.text().then(read, () => read(null));
  }

  function send() {
    if (!chosen) return;
    const data = new FormData();
    data.set("file", chosen.file);
    startTransition(async () => {
      let result: ImportState;
      try {
        result = await importCourseFile(IDLE, data);
      } catch {
        result = { kind: "failed", error: IMPORT_NO_CLEAR_ANSWER };
      }
      startTransition(() => {
        setReply(result);
        if (result.kind !== "failed") setChosen(null);
      });
    });
  }

  const preview = chosen && chosen.text !== undefined ? importPreview(chosen.text, courses, masterclasses, openedFrom) : null;
  const done = reply.kind === "done" && reply.outcome ? reply.outcome : null;

  const footer = done ? (
    <>
      <Button variant="ghost" onClick={startOver}>
        Import another file
      </Button>
      <Link href={`/host/courses/${done.courseId}`} className={buttonClass()} onClick={close}>
        See Course
      </Link>
    </>
  ) : (
    <>
      <Button variant="ghost" disabled={pending} onClick={close}>
        Cancel
      </Button>
      <Button icon="upload" loading={pending} disabled={!preview} onClick={send}>
        {pending ? "Importing…" : reply.kind === "failed" ? "Import again" : importButtonLabel(preview ?? { kind: "none" })}
      </Button>
    </>
  );

  return (
    <OpenImport value={setOpen}>
      {children}
      <Drawer open={open} onClose={close} title="Import Course" busy={pending} footer={footer}>
        <div className={styles.flow}>
          {done ? (
            <Imported outcome={done} />
          ) : (
            <>
              <FileField
                label="Import file"
                name="file"
                accept=".json,application/json"
                file={chosen?.file ?? null}
                onChange={choose}
                hint="One .json file per Course, at most 5 MB"
                error={fileError ?? undefined}
                disabled={pending}
              />
              <FormFeedback
                state={reply}
                refusedLead={problemsLead}
                numbered
                testIds={{ refused: "import-problems", failed: "import-error" }}
              />
              {preview && reply.kind !== "failed" && <ImportPreviewPanel preview={preview} />}
            </>
          )}
        </div>
      </Drawer>
    </OpenImport>
  );
}

function problemsLead(count: number): string {
  return `${countOf(count, "problem")} in the file. Nothing was changed. Fix the file, then choose it again.`;
}

// What the import did: the Course's size, then how its Questions changed.
function Imported({ outcome }: { outcome: ImportOutcome }) {
  const changes = [
    ["Added", outcome.questionsAdded],
    ["Updated", outcome.questionsUpdated],
    ["Retired", outcome.questionsRetired],
  ] as const;
  return (
    <>
      <FormFeedback state={{ kind: "done", outcome }} describe={describeImport} testIds={{ done: "import-outcome" }} />
      {changes.every(([, count]) => count === 0) ? (
        <p className={styles.unchanged}>No Question was added, updated or retired.</p>
      ) : (
        <section aria-labelledby="import-changes" className={styles.changes}>
          <h3 id="import-changes" className={styles.heading}>
            Questions
          </h3>
          <StatTiles columns={3} label="Questions">
            {changes.map(([label, count]) => (
              <StatTile key={label} label={label} value={count} />
            ))}
          </StatTiles>
        </section>
      )}
    </>
  );
}

function describeImport(outcome: ImportOutcome): string {
  return (
    `Imported ${outcome.courseTitle}: ${countOf(outcome.workshops, "Workshop")}, ` +
    `${countOf(outcome.lessons, "Lesson")}, ${countOf(outcome.questions, "Question")}.`
  );
}
