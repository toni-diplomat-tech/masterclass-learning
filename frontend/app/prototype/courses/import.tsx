"use client";
// PROTOTYPE, throwaway. The Import file flow: one state and its pieces. Variants only decide where the pieces go.
import { useId, useState, type ReactNode } from "react";
import { Btn, Icon, type IconName } from "../back-office/parts";
import { CHOSEN, courseCounts, lessonCount, peekInto, refuseFile, replyFor, total, type Chosen, type Course, type FileKey, type Outcome, type Peek, type Reply } from "./data";
import s from "./courses.module.scss";

export type Step = "choose" | "check" | "busy" | "result";
const UPLOAD_MS = 1800;

const find = (courses: Course[], peek: Peek) => courses.find((c) => c.slug.toLowerCase() === peek?.slug.toLowerCase());

export type ImportProps = { courses: Course[]; file: FileKey; step: Step; onDone: (outcome: Outcome) => void };

export function useImport({ courses, file, step, onDone }: ImportProps) {
  // ?step= opens the flow at a later moment, for links and screenshots.
  const seed = step === "choose" ? null : CHOSEN[file];
  const seedError = seed && refuseFile(seed);
  const seedReply = step === "result" && seed && !seedError ? replyFor(file, seed.peek, find(courses, seed.peek)) : null;
  const [chosen, setChosen] = useState<Chosen | null>(seedError || (seedReply && seedReply.kind !== "failed") ? null : seed);
  const [error, setError] = useState<string | null>(seedError);
  const [busy, setBusy] = useState(step === "busy");
  const [reply, setReply] = useState<Reply | null>(seedReply);

  function choose(next: Chosen) {
    const refused = refuseFile(next);
    setReply(null);
    setError(refused);
    setChosen(refused ? null : next);
  }

  return {
    courses,
    chosen,
    error,
    busy,
    reply,
    chooseScenario: () => choose(CHOSEN[file]),
    async chooseReal(real: File) {
      choose({ name: real.name, size: real.size, peek: refuseFile(real) ? null : peekInto(await real.text()) });
    },
    again() {
      setReply(null);
      setChosen(null);
      setError(null);
    },
    send() {
      if (!chosen) return;
      setBusy(true);
      setReply(null);
      window.setTimeout(() => {
        const next = replyFor(file, chosen.peek, find(courses, chosen.peek));
        setBusy(false);
        setReply(next);
        // A refused file has to be fixed on disk, so it is let go; after a failure it is kept for another try.
        if (next.kind !== "failed") setChosen(null);
        if (next.kind === "done") onDone(next.outcome);
      }, UPLOAD_MS);
    },
  };
}
export type Importing = ReturnType<typeof useImport>;

const ICONS: Record<"error" | "warning" | "success" | "info", IconName> = { error: "alert", warning: "alert", success: "check", info: "file" };
export function Note({ tone, children }: { tone: keyof typeof ICONS; children: ReactNode }) {
  return (
    <div className={s.note} data-tone={tone} role={tone === "error" ? "alert" : "status"}>
      <Icon name={ICONS[tone]} size={16} />
      <div>{children}</div>
    </div>
  );
}

const size = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`);

/** The native input stretched over a dashed box: click, keyboard and dropping a file work without any drag code. */
export function FileField({ im }: { im: Importing }) {
  const id = useId();
  const { chosen } = im;
  return (
    <div className={s.fileField}>
      <label htmlFor={id}>Import file</label>
      <div className={s.fileBox} data-chosen={chosen !== null} data-invalid={im.error !== null}>
        <Icon name={chosen ? "file" : "upload"} size={20} />
        <span>
          <b>{chosen ? chosen.name : "Choose a file or drop it here"}</b>
          <small id={`${id}-hint`}>{chosen ? `${size(chosen.size)} · choose or drop another to replace it` : "One .json file per Course, at most 5 MB"}</small>
        </span>
        <input
          id={id}
          type="file"
          accept=".json,application/json"
          disabled={im.busy}
          aria-describedby={`${id}-hint${im.error ? ` ${id}-error` : ""}`}
          aria-invalid={im.error ? true : undefined}
          onChange={(event) => {
            const [real] = event.target.files ?? [];
            event.target.value = "";
            if (real) void im.chooseReal(real);
          }}
        />
      </div>
      {im.error && (
        <p className={s.fieldError} id={`${id}-error`} role="alert">
          {im.error}
        </p>
      )}
      {!im.busy && (
        <button type="button" className={s.protoPick} onClick={im.chooseScenario}>
          Prototype: choose the scenario&rsquo;s file
        </button>
      )}
    </div>
  );
}

/** What the file will do, worked out in the browser from its own JSON and the Course list. It does not check the file. */
export function Preview({ im, openedFrom }: { im: Importing; openedFrom?: Course }) {
  const { chosen, courses } = im;
  if (!chosen) return null;
  const { peek } = chosen;
  if (!peek) return <Note tone="info">No preview: this file can&rsquo;t be read here. Import it to see what is wrong with it.</Note>;
  const known = find(courses, peek);
  const twin = known ? undefined : courses.find((c) => c.title.toLowerCase() === peek.title.toLowerCase());
  const rows: [string, number | undefined, number][] = [
    ["Workshops", known?.workshops.length, peek.workshops],
    ["Lessons", known && lessonCount(known), peek.lessons],
    ["Questions", known && total(courseCounts(known)), peek.questions],
  ];
  return (
    <section className={s.preview} aria-label="What this file does">
      <div className={s.previewTitle}>
        <small>{known ? "Updates the Course" : "Adds a new Course"}</small>
        <b>{peek.title}</b>
        <code>{peek.slug}</code>
      </div>
      <table>
        <thead>
          <tr>
            <td />
            {known && <th scope="col">Now</th>}
            <th scope="col">In the file</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, now, next]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {known && <td>{now}</td>}
              <td data-changed={known && now !== next}>{next}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {known && <p>Anything missing from the file is retired, not deleted: past Answers keep their Questions.</p>}
      {known?.openIn && (
        <Note tone="warning">
          <b>{known.openIn}</b> is Open with this Course. Its Workshops and the Questions of its next Sessions change too.
        </Note>
      )}
      {openedFrom && !twin && known?.id !== openedFrom.id && (
        <Note tone="warning">
          This file is not for <b>{openedFrom.title}</b>, which stays as it is.
        </Note>
      )}
      {twin && (
        <Note tone="warning">
          There is already a <b>{twin.title}</b>, with the slug <code>{twin.slug}</code>. This file adds a second one, and a Course can&rsquo;t be deleted.
        </Note>
      )}
    </section>
  );
}

export function Problems({ problems }: { problems: string[] }) {
  const [copied, setCopied] = useState(false);
  return (
    <section className={s.problems} aria-label="Problems in the Import file">
      <Note tone="error">
        <b>{problems.length === 1 ? "1 problem in the file." : `${problems.length} problems in the file.`}</b> Nothing was changed. Fix the file, then choose it again.
      </Note>
      {problems.length > 1 && (
        <Btn
          icon={copied ? "check" : "copy"}
          onClick={() => {
            void navigator.clipboard?.writeText(problems.join("\n"));
            setCopied(true);
          }}
        >
          {copied ? "Copied" : `Copy all ${problems.length}`}
        </Btn>
      )}
      <ol data-single={problems.length === 1}>
        {problems.map((problem, i) => (
          <li key={i}>{problem}</li>
        ))}
      </ol>
    </section>
  );
}

export function Done({ outcome, children }: { outcome: Outcome; children?: ReactNode }) {
  const changes = [
    ["Added", outcome.added],
    ["Updated", outcome.updated],
    ["Retired", outcome.retired],
  ] as const;
  return (
    <section className={s.done}>
      <Note tone="success">
        <b>Imported {outcome.title}.</b> {outcome.workshops} Workshops, {outcome.lessons} Lessons, {outcome.questions} Questions.
      </Note>
      {changes.every(([, n]) => n === 0) ? (
        <p>No Question was added, updated or retired.</p>
      ) : (
        <>
          <h3>Questions</h3>
          <dl className={s.changes}>
            {changes.map(([label, n]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{n}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {children}
    </section>
  );
}

export const Failed = () => (
  <Note tone="error">
    <b>No clear answer from the server.</b> The Course may or may not have changed. Import the same file again: doing it twice is safe.
  </Note>
);

export function SendButton({ im }: { im: Importing }) {
  const { chosen, busy } = im;
  const known = chosen?.peek && find(im.courses, chosen.peek);
  const label = known ? "Update Course" : chosen?.peek ? "Add Course" : "Import";
  return (
    <Btn kind="primary" icon={busy ? undefined : "upload"} disabled={!chosen || busy} onClick={im.send}>
      {busy && <i className={s.spinner} />}
      {busy ? "Importing…" : im.reply?.kind === "failed" ? "Import again" : label}
    </Btn>
  );
}
