import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card } from "@/components/card";
import { Icon } from "@/components/icon";
import { Stack } from "@/components/page";
import { Skeleton } from "@/components/skeleton";
import { EmptyState } from "@/components/text";
import { courseTotals, masterclassesPerCourse, noQuestionsSummary, workshopsWithoutQuestions } from "@/lib/course-figures";
import { listCourses, type CourseOverview } from "@/lib/courses";
import { requireHost } from "@/lib/host-session";
import { listMasterclasses } from "@/lib/masterclasses";
import { ImportForm } from "@/app/host/import-form";
import { CoursesHeader } from "./courses-header";
import styles from "./courses.module.scss";

export const metadata: Metadata = { title: "Courses · Masterclass Quiz", robots: { index: false, follow: false } };

// The Courses list: a dense table from `lg`, a strip per Course below it. Today's import form stays under the
// list until the import drawer replaces it.
export default function CoursesPage() {
  return (
    <Stack gap="lg">
      <CoursesHeader />
      <Suspense fallback={<Skeleton kind="table" count={4} />}>
        <Courses />
      </Suspense>
    </Stack>
  );
}

async function Courses() {
  await requireHost();
  const [courses, masterclasses] = await Promise.all([listCourses(), listMasterclasses()]);
  const perCourse = masterclassesPerCourse(masterclasses);
  return (
    <>
      {courses.length === 0 ? (
        <EmptyState title="No Courses yet" icon="book">
          An Import file holds one Course: its Workshops, Lessons and Questions. Import one below.
        </EmptyState>
      ) : (
        <CourseTable courses={courses} masterclasses={perCourse} />
      )}
      <section aria-labelledby="import-course" className={styles.section}>
        <h2 id="import-course">Import Course</h2>
        <Card>
          <ImportForm />
        </Card>
      </section>
    </>
  );
}

function CourseTable({ courses, masterclasses }: { courses: CourseOverview[]; masterclasses: Map<number, number> }) {
  return (
    <Card padded={false} as="div" className={styles.card}>
      <table className={styles.table}>
        <caption className={styles.srOnly}>Courses</caption>
        <thead>
          <tr>
            <th scope="col">Course</th>
            <th scope="col">Workshops</th>
            <th scope="col">Lessons</th>
            <th scope="col">Questions</th>
            <th scope="col">Easy</th>
            <th scope="col">Medium</th>
            <th scope="col">Hard</th>
            <th scope="col">Masterclasses</th>
          </tr>
        </thead>
        <tbody>
          {courses.map((course) => (
            <CourseRow key={course.id} course={course} masterclasses={masterclasses.get(course.id) ?? 0} />
          ))}
        </tbody>
      </table>
    </Card>
  );
}

// The whole row opens the Course, through the one link in its row header (stretched over the row).
function CourseRow({ course, masterclasses }: { course: CourseOverview; masterclasses: number }) {
  const totals = courseTotals(course);
  const empty = workshopsWithoutQuestions(course).length;
  const figures: [string, number][] = [
    ["Workshops", totals.workshops],
    ["Lessons", totals.lessons],
    ["Questions", totals.questions],
    ["Easy", totals.difficulty.easy],
    ["Medium", totals.difficulty.medium],
    ["Hard", totals.difficulty.hard],
    ["Masterclasses", masterclasses],
  ];
  return (
    <tr data-testid="course" className={styles.row}>
      <th scope="row" className={styles.course}>
        <Link href={`/host/courses/${course.id}`} className={styles.rowLink}>
          {course.title}
        </Link>
        {empty > 0 && (
          <span className={styles.warning}>
            <Icon name="alert" />
            {noQuestionsSummary(empty)}
          </span>
        )}
      </th>
      {figures.map(([label, value]) => (
        <td key={label} data-label={label} className={styles.figure}>
          {value}
        </td>
      ))}
    </tr>
  );
}
