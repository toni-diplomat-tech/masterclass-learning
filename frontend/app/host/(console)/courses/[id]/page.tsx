import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/icon";
import { Meter } from "@/components/meter";
import { Notice } from "@/components/notice";
import { PageHeader, Stack } from "@/components/page";
import { Skeleton } from "@/components/skeleton";
import { StatTile, StatTiles } from "@/components/stat-tiles";
import { EmptyState } from "@/components/text";
import { countOf, courseTotals, noQuestionsWarning, questionCount, sharedMeterMax } from "@/lib/course-figures";
import { listCourses, type LessonOverview, type WorkshopWithLessons } from "@/lib/courses";
import type { DifficultyCounts } from "@/lib/domain";
import { workshopLabel } from "@/lib/format";
import { requireHost } from "@/lib/host-session";
import { previewCourse, previewMasterclass } from "@/lib/import-preview";
import { listMasterclasses } from "@/lib/masterclasses";
import { ImportCourse, ImportCourseButton } from "../import-course";
import { WorkshopList } from "./workshop-list";
import styles from "./course-page.module.scss";

export const metadata: Metadata = { title: "Course · Masterclass Quiz", robots: { index: false, follow: false } };

// One Course's page: Import Course in its header, its figures, a warning for a Workshop without Questions, and its Workshops as rows that
// unfold into their Lessons. The Course is picked out of the Courses list, which carries everything shown.
export default function CoursePage({ params }: PageProps<"/host/courses/[id]">) {
  return (
    <Suspense fallback={<CoursePageSkeleton />}>
      <CourseContent params={params} />
    </Suspense>
  );
}

async function CourseContent({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  await requireHost();
  const [courses, masterclasses] = await Promise.all([listCourses(), listMasterclasses()]);
  const course = courses.find((candidate) => candidate.id === id);
  if (!course) notFound();
  const totals = courseTotals(course);
  const warning = noQuestionsWarning(course);
  const max = sharedMeterMax(course);

  return (
    <ImportCourse
      courses={courses.map(previewCourse)}
      masterclasses={masterclasses.map(previewMasterclass)}
      openedFrom={{ id: course.id, title: course.title }}
    >
      <Stack gap="lg">
        <PageHeader breadcrumbs={[{ href: "/host/courses", label: "Courses" }]} title={course.title} actions={<ImportCourseButton />} />
        <StatTiles columns={3} label="Figures">
          <StatTile label="Workshops" value={totals.workshops} />
          <StatTile label="Lessons" value={totals.lessons} />
          <StatTile label="Questions" value={totals.questions} />
        </StatTiles>
        {warning && <Notice tone="warning">{warning}</Notice>}
        {course.workshops.length === 0 ? (
          <EmptyState title="This Course has no Workshops" icon="book">
            Import the Course again with its Workshops.
          </EmptyState>
        ) : (
          <WorkshopList>
            {course.workshops.map((workshop) => (
              <Workshop key={workshop.id} workshop={workshop} max={max} />
            ))}
          </WorkshopList>
        )}
      </Stack>
    </ImportCourse>
  );
}

const LEVELS = [
  ["easy", "Easy"],
  ["medium", "Medium"],
  ["hard", "Hard"],
] as const;

// A Workshop as a native <details>: its summary is the row (title, size, the three counts over meters on the
// page's one scale); open, it lists its Lessons.
function Workshop({ workshop, max }: { workshop: WorkshopWithLessons; max: number }) {
  const questions = questionCount(workshop.questions);
  return (
    <details className={styles.workshop}>
      <summary className={styles.summary}>
        <span className={styles.row}>
          <span className={styles.name}>
            <Icon name="chevron-right" className={styles.chevron} />
            <span className={styles.nameText}>
              <span className={styles.title}>{workshopLabel(workshop.number, workshop.title)}</span>
              <span className={styles.meta}>
                {countOf(workshop.lessons.length, "Lesson")} · {countOf(questions, "Question")}
              </span>
              {questions === 0 && (
                <span className={styles.warning}>
                  <Icon name="alert" />
                  No Questions
                </span>
              )}
            </span>
          </span>
          <Levels counts={workshop.questions} max={max} />
        </span>
      </summary>
      {workshop.lessons.length === 0 ? (
        <p className={styles.noLessons}>No Lessons</p>
      ) : (
        <ul className={styles.lessons}>
          {workshop.lessons.map((lesson) => (
            <Lesson key={lesson.id} lesson={lesson} />
          ))}
        </ul>
      )}
    </details>
  );
}

function Lesson({ lesson }: { lesson: LessonOverview }) {
  return (
    <li className={`${styles.row} ${styles.lesson}`}>
      <a href={lesson.url} target="_blank" rel="noreferrer" className={styles.lessonLink}>
        <span>{workshopLabel(lesson.number, lesson.title)}</span>
        <Icon name="external" className={styles.external} />
        <span className={styles.srOnly}>(opens in a new tab)</span>
      </a>
      <Levels counts={lesson.questions} />
    </li>
  );
}

// The three Difficulty counts, each with its name (shown on phones, under the column heads from `md`), zeros
// muted; with `max`, a neutral Meter under each on the page's shared scale.
function Levels({ counts, max }: { counts: DifficultyCounts; max?: number }) {
  return LEVELS.map(([level, label]) => (
    <span key={level} className={styles.level} data-zero={counts[level] === 0 || undefined}>
      <span className={styles.levelLabel}>{label}</span>
      <span className={styles.levelValue}>{counts[level]}</span>
      {max !== undefined && <Meter value={counts[level]} max={max} className={styles.levelMeter} />}
    </span>
  ));
}

function CoursePageSkeleton() {
  return (
    <Stack gap="lg">
      <div className={styles.skeletonHeader}>
        <Skeleton kind="text" count={2} />
      </div>
      <Skeleton kind="tiles" count={3} />
      <Skeleton kind="table" count={4} />
    </Stack>
  );
}
