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
import { previewCourse, previewMasterclass } from "@/lib/import-preview";
import { requireHost } from "@/lib/host-session";
import { listMasterclasses } from "@/lib/masterclasses";
import { CoursesHeader } from "./courses-header";
import { ImportCourse, ImportCourseButton } from "./import-course";
import styles from "./courses.module.scss";

export const metadata: Metadata = { title: "Courses · Masterclass Quiz", robots: { index: false, follow: false } };

// The Courses list: a dense table from `lg`, a strip per Course below it. Import Course sits in the header, or in
// the empty state when there are no Courses (one filled red button either way); none while loading or failed.
export default function CoursesPage() {
  return (
    <Suspense
      fallback={
        <Stack gap="lg">
          <CoursesHeader />
          <Skeleton kind="table" count={4} />
        </Stack>
      }
    >
      <Courses />
    </Suspense>
  );
}

async function Courses() {
  await requireHost();
  const [courses, masterclasses] = await Promise.all([listCourses(), listMasterclasses()]);
  const perCourse = masterclassesPerCourse(masterclasses);
  return (
    <ImportCourse courses={courses.map(previewCourse)} masterclasses={masterclasses.map(previewMasterclass)}>
      <Stack gap="lg">
        <CoursesHeader actions={courses.length > 0 ? <ImportCourseButton /> : undefined} />
        {courses.length === 0 ? (
          <EmptyState title="No Courses yet" icon="book" action={<ImportCourseButton />}>
            An Import file holds one Course: its Workshops, Lessons and Questions.
          </EmptyState>
        ) : (
          <CourseTable courses={courses} masterclasses={perCourse} />
        )}
      </Stack>
    </ImportCourse>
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
