"use client";
// PROTOTYPE, throwaway. A, B and C disagree about where Courses, their Workshops and the Import flow live. D is the verdict.
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Btn, Icon } from "../back-office/parts";
import o from "../back-office/prototype.module.scss";
import { courseCounts, emptyWorkshops, lessonCount, pad, total, type Counts, type Course, type FileKey, type Outcome, type Workshop } from "./data";
import { Done, Failed, FileField, Note, Preview, Problems, SendButton, useImport, type Step } from "./import";
import s from "./courses.module.scss";

export type V = {
  courses: Course[];
  state: "ready" | "loading" | "error";
  current: Course | undefined;
  importing: boolean;
  file: FileKey;
  step: Step;
  show: (id: number | null) => void;
  startImport: () => void;
  closeImport: () => void;
  retry: () => void;
  onDone: (outcome: Outcome) => void;
};

const LEVELS = [
  ["easy", "Easy"],
  ["medium", "Medium"],
  ["hard", "Hard"],
] as const;

// ---- Shared by the variants: states, not layouts ---------------------------------------------------

const ImportButton = ({ v }: { v: V }) => (
  <Btn kind="primary" icon="upload" onClick={v.startImport}>
    Import Course
  </Btn>
);

/** Loading, failed and empty; otherwise the children. */
function Ready({ v, children }: { v: V; children: ReactNode }) {
  if (v.state === "loading") {
    return (
      <div className={s.skeleton} role="status">
        <span className={s.hidden}>Loading…</span>
        {[0, 1, 2, 3].map((i) => (
          <i key={i} />
        ))}
      </div>
    );
  }
  if (v.state === "error") {
    return (
      <div className={s.empty} role="alert">
        <Icon name="alert" size={28} />
        <b>The Courses could not be loaded</b>
        <p>The server did not answer.</p>
        <Btn onClick={v.retry}>Try again</Btn>
      </div>
    );
  }
  if (v.courses.length === 0) {
    return (
      <div className={s.empty}>
        <Icon name="book" size={28} />
        <b>No Courses yet</b>
        <p>An Import file holds one Course: its Workshops, Lessons and Questions.</p>
        <ImportButton v={v} />
      </div>
    );
  }
  return children;
}

function GapNote({ course }: { course: Course }) {
  const gaps = emptyWorkshops(course);
  const [first] = gaps;
  if (!first) return null;
  return (
    <Note tone="warning">
      <b>{gaps.map((w) => pad(w.number, w.title)).join(", ")}</b> {gaps.length === 1 ? "has" : "have"} no Questions. {gaps.length === 1 ? "Its Session" : "Their Sessions"} can&rsquo;t start, and neither can any after Workshop {first.number}.
    </Note>
  );
}

const Bar = ({ value, max }: { value: number; max: number }) => (
  <svg className={s.meter} viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden>
    <rect width="100" height="4" />
    {value > 0 && <rect width={(value / max) * 100} height="4" />}
  </svg>
);

function LessonLink({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

/** The flow's pieces one under the other, for a narrow place. */
function ImportBody({ v, openedFrom, im, wide = false }: { v: V; openedFrom?: Course; im: ReturnType<typeof useImport>; wide?: boolean }) {
  const { reply } = im;
  if (reply?.kind === "done") {
    return (
      <Done outcome={reply.outcome}>
        <div className={o.row}>
          <Btn kind="primary" onClick={() => v.show(reply.outcome.courseId)}>
            See Course
          </Btn>
          <Btn kind="ghost" onClick={im.again}>
            Import another file
          </Btn>
        </div>
      </Done>
    );
  }
  return (
    <div className={wide ? s.wideFlow : s.flow}>
      <FileField im={im} />
      <div className={s.flow}>
        {reply?.kind === "refused" && <Problems problems={reply.problems} />}
        {reply?.kind === "failed" && <Failed />}
        {reply?.kind !== "failed" && <Preview im={im} openedFrom={openedFrom} />}
      </div>
    </div>
  );
}

// ---- A: Table, page, drawer ------------------------------------------------------------------------

function Drawer({ v, sticky = false }: { v: V; sticky?: boolean }) {
  const im = useImport(v);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const close = () => {
    if (!im.busy) v.closeImport();
  };
  return (
    <>
      <div className={o.scrim} />
      <section
        ref={ref}
        tabIndex={-1}
        className={`${o.drawer} ${s.drawer}`}
        role="dialog"
        aria-label="Import Course"
        onKeyDown={(event) => {
          if (event.key === "Escape") close();
        }}
      >
        <header>
          <h2>Import Course</h2>
          <Btn kind="ghost" icon="close" title="Close" onClick={close} disabled={im.busy} />
        </header>
        <div className={sticky ? s.drawerScroll : undefined}>
          <ImportBody v={v} openedFrom={v.current} im={im} />
        </div>
        {im.reply?.kind !== "done" && (
          <footer>
            <SendButton im={im} />
            <Btn kind="ghost" onClick={close} disabled={im.busy}>
              Cancel
            </Btn>
          </footer>
        )}
      </section>
    </>
  );
}

export function VariantA({ v }: { v: V }) {
  return (
    <>
      {v.current ? <CoursePageA v={v} course={v.current} /> : <ListA v={v} />}
      {v.importing && <Drawer v={v} />}
    </>
  );
}

function ListA({ v }: { v: V }) {
  return (
    <>
      <div className={o.head}>
        <h1>Courses</h1>
        <ImportButton v={v} />
      </div>
      <Ready v={v}>
        <div className={`${o.card} ${o.flush} ${o.scroller}`}>
          <table className={o.table}>
            <thead>
              <tr>
                <th>Course</th>
                <th>Workshops</th>
                <th>Lessons</th>
                <th>Easy</th>
                <th>Medium</th>
                <th>Hard</th>
              </tr>
            </thead>
            <tbody>
              {v.courses.map((c) => {
                const counts = courseCounts(c);
                return (
                  <tr key={c.id} onClick={() => v.show(c.id)}>
                    <th>
                      <button type="button" className={o.link}>
                        {c.title}
                      </button>
                    </th>
                    <td>{c.workshops.length}</td>
                    <td>{lessonCount(c)}</td>
                    <td>{counts.easy}</td>
                    <td>{counts.medium}</td>
                    <td>{counts.hard}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Ready>
    </>
  );
}

function Crumbs({ v, course }: { v: V; course: Course }) {
  return (
    <div className={o.crumbs}>
      <button type="button" onClick={() => v.show(null)}>
        Courses
      </button>
      <Icon name="right" size={14} />
      <span>{course.title}</span>
    </div>
  );
}

function CoursePageA({ v, course }: { v: V; course: Course }) {
  return (
    <>
      <Crumbs v={v} course={course} />
      <div className={o.head}>
        <h1>{course.title}</h1>
        <ImportButton v={v} />
      </div>
      <div className={`${o.card} ${o.flush} ${o.scroller}`}>
        <table className={`${o.table} ${s.grouped}`}>
          <thead>
            <tr>
              <th>Lesson</th>
              <th>Easy</th>
              <th>Medium</th>
              <th>Hard</th>
            </tr>
          </thead>
          <tbody>
            {course.workshops.map((w) => (
              <Fragment key={w.number}>
                <tr className={s.groupRow}>
                  <th>{pad(w.number, w.title)}</th>
                  <td>{w.questions.easy}</td>
                  <td>{w.questions.medium}</td>
                  <td>{w.questions.hard}</td>
                </tr>
                {w.lessons.map((l) => (
                  <tr key={l.number}>
                    <td>
                      <LessonLink url={l.url}>{pad(l.number, l.title)}</LessonLink>
                    </td>
                    <td>{l.questions.easy}</td>
                    <td>{l.questions.medium}</td>
                    <td>{l.questions.hard}</td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// ---- B: Everything stacked -------------------------------------------------------------------------

function PanelB({ v }: { v: V }) {
  const im = useImport(v);
  return (
    <section className={o.card}>
      <ImportBody v={v} im={im} wide />
      {im.reply?.kind !== "done" && (
        <div className={o.row}>
          <SendButton im={im} />
        </div>
      )}
    </section>
  );
}

const Stack = ({ counts }: { counts: Counts }) => (
  <span className={s.chips}>
    {LEVELS.map(([level, label]) => (
      <span key={level} data-level={level}>
        {label} <b>{counts[level]}</b>
      </span>
    ))}
  </span>
);

export function VariantB({ v }: { v: V }) {
  return (
    <>
      <h1>Courses</h1>
      <PanelB v={v} />
      <Ready v={v}>
        {v.courses.map((c) => (
          <article key={c.id} className={o.card}>
            <div className={o.head}>
              <h2>{c.title}</h2>
              <Stack counts={courseCounts(c)} />
            </div>
            <GapNote course={c} />
            <div className={o.cards}>
              {c.workshops.map((w) => (
                <details key={w.number} className={s.tileB}>
                  <summary>
                    <b>{pad(w.number, w.title)}</b>
                    <Stack counts={w.questions} />
                    <small>{w.lessons.length} Lessons</small>
                  </summary>
                  <ul>
                    {w.lessons.map((l) => (
                      <li key={l.number}>
                        <LessonLink url={l.url}>{pad(l.number, l.title)}</LessonLink> <small>{total(l.questions)} Questions</small>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          </article>
        ))}
      </Ready>
    </>
  );
}

// ---- C: Side by side, Import as a page of its own --------------------------------------------------

function ImportPage({ v }: { v: V }) {
  const im = useImport(v);
  const at = im.reply ? 2 : im.chosen ? 1 : 0;
  return (
    <>
      <div className={o.crumbs}>
        <button type="button" onClick={v.closeImport}>
          Courses
        </button>
        <Icon name="right" size={14} />
        <span>Import Course</span>
      </div>
      <h1>Import Course</h1>
      <ol className={s.steps}>
        {["Choose", "Check", "Result"].map((label, i) => (
          <li key={label} aria-current={i === at ? "step" : undefined}>
            {i + 1}. {label}
          </li>
        ))}
      </ol>
      <div className={o.card}>
        <ImportBody v={v} im={im} wide />
        {im.reply?.kind !== "done" && (
          <div className={o.row}>
            <SendButton im={im} />
          </div>
        )}
      </div>
    </>
  );
}

export function VariantC({ v }: { v: V }) {
  const course = v.current ?? v.courses[0];
  if (v.importing) return <ImportPage v={v} />;
  const max = course ? Math.max(1, ...course.workshops.flatMap((w) => Object.values(w.questions))) : 1;
  return (
    <>
      <div className={o.head}>
        <h1>Courses</h1>
        <ImportButton v={v} />
      </div>
      <Ready v={v}>
        <div className={s.split}>
          <nav aria-label="Courses" className={s.pickList}>
            {v.courses.map((c) => (
              <button key={c.id} type="button" aria-current={c === course ? "true" : undefined} onClick={() => v.show(c.id)}>
                <b>{c.title}</b>
                <small>
                  {c.workshops.length} Workshops · {total(courseCounts(c))} Questions
                </small>
              </button>
            ))}
          </nav>
          {course && (
            <div className={s.splitBody}>
              <h2>{course.title}</h2>
              <GapNote course={course} />
              <table className={s.matrix}>
                <thead>
                  <tr>
                    <th />
                    {LEVELS.map(([level, label]) => (
                      <th key={level}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {course.workshops.map((w) => (
                    <tr key={w.number}>
                      <th>
                        {pad(w.number, w.title)}
                        <small>{w.lessons.map((l) => l.title).join(" · ")}</small>
                      </th>
                      {LEVELS.map(([level]) => (
                        <td key={level}>
                          <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden>
                            <circle cx="28" cy="28" r={Math.sqrt(w.questions[level] / max) * 26} />
                          </svg>
                          <b>{w.questions[level]}</b>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Ready>
    </>
  );
}

// ---- D: the verdict --------------------------------------------------------------------------------
// A's table, Course page and drawer. Refined: the warning about a Workshop without Questions (B, C), Workshops that
// unfold into their Lessons with a neutral meter under each count, strips instead of a sideways table on phones,
// and a drawer whose Import button stays in reach under 40 problems.

export function VariantD({ v }: { v: V }) {
  return (
    <>
      {v.current ? <CoursePageD v={v} course={v.current} /> : <ListD v={v} />}
      {v.importing && <Drawer v={v} sticky />}
    </>
  );
}

function ListD({ v }: { v: V }) {
  return (
    <>
      <div className={o.head}>
        <div>
          <h1>Courses</h1>
          <p>What you teach. Each Course comes from its Import file.</p>
        </div>
        {v.state === "ready" && v.courses.length > 0 && <ImportButton v={v} />}
      </div>
      <Ready v={v}>
        <table className={s.courseTable}>
          <thead>
            <tr>
              <th scope="col">Course</th>
              <th scope="col">Workshops</th>
              <th scope="col">Lessons</th>
              <th scope="col">Questions</th>
              {LEVELS.map(([level, label]) => (
                <th scope="col" key={level}>
                  {label}
                </th>
              ))}
              <th scope="col">Masterclasses</th>
            </tr>
          </thead>
          <tbody>
            {v.courses.map((c) => {
              const counts = courseCounts(c);
              const gaps = emptyWorkshops(c).length;
              return (
                <tr key={c.id}>
                  <th scope="row">
                    <button type="button" className={o.link} onClick={() => v.show(c.id)}>
                      {c.title}
                    </button>
                    {gaps > 0 && (
                      <span className={s.gap}>
                        <Icon name="alert" size={14} />
                        {gaps === 1 ? "1 Workshop has" : `${gaps} Workshops have`} no Questions
                      </span>
                    )}
                  </th>
                  <td data-label="Workshops">{c.workshops.length}</td>
                  <td data-label="Lessons">{lessonCount(c)}</td>
                  <td data-label="Questions">{total(counts)}</td>
                  {LEVELS.map(([level, label]) => (
                    <td key={level} data-label={label}>
                      {counts[level]}
                    </td>
                  ))}
                  <td data-label="Masterclasses">{c.masterclasses}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Ready>
    </>
  );
}

function CoursePageD({ v, course }: { v: V; course: Course }) {
  const [allOpen, setAllOpen] = useState(false);
  const counts = courseCounts(course);
  const max = Math.max(1, ...course.workshops.flatMap((w) => Object.values(w.questions)));
  return (
    <>
      <Crumbs v={v} course={course} />
      <div className={o.head}>
        <h1>{course.title}</h1>
        <ImportButton v={v} />
      </div>
      <div className={s.tiles}>
        {(
          [
            ["Workshops", course.workshops.length],
            ["Lessons", lessonCount(course)],
            ["Questions", total(counts)],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>
      <GapNote course={course} />
      <div className={o.head}>
        <h2>Workshops</h2>
        <Btn kind="ghost" onClick={() => setAllOpen(!allOpen)}>
          {allOpen ? "Hide all Lessons" : "Show all Lessons"}
        </Btn>
      </div>
      <div className={s.workshops} key={String(allOpen)}>
        <div className={s.levelHead} aria-hidden>
          <span>Workshop</span>
          {LEVELS.map(([level, label]) => (
            <span key={level}>{label}</span>
          ))}
        </div>
        {course.workshops.map((w) => (
          <WorkshopD key={w.number} workshop={w} max={max} open={allOpen} />
        ))}
      </div>
    </>
  );
}

const LevelCells = ({ counts, max }: { counts: Counts; max?: number }) =>
  LEVELS.map(([level, label]) => (
    <span key={level} className={s.level} data-zero={counts[level] === 0}>
      <em>{label}</em>
      <b>{counts[level]}</b>
      {max && <Bar value={counts[level]} max={max} />}
    </span>
  ));

function WorkshopD({ workshop, max, open }: { workshop: Workshop; max: number; open: boolean }) {
  return (
    <details open={open}>
      <summary>
        <span className={s.workshopName}>
          <Icon name="right" size={14} />
          <span>
            <b>{pad(workshop.number, workshop.title)}</b>
            <small>
              {workshop.lessons.length} Lessons · {total(workshop.questions)} Questions
            </small>
          </span>
        </span>
        <LevelCells counts={workshop.questions} max={max} />
      </summary>
      <ul>
        {workshop.lessons.map((l) => (
          <li key={l.number}>
            <LessonLink url={l.url}>
              {pad(l.number, l.title)}
              <Icon name="out" size={14} />
            </LessonLink>
            <LevelCells counts={l.questions} />
          </li>
        ))}
      </ul>
    </details>
  );
}
