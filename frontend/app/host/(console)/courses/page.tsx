import { Suspense } from "react";
import { Card } from "@/components/card";
import { DataTable, type Column } from "@/components/data-table";
import { Page, PageHeader, Stack } from "@/components/page";
import { EmptyState } from "@/components/text";
import { listCourses, type CourseOverview, type WorkshopOverview } from "@/lib/courses";
import { workshopLabel } from "@/lib/format";
import { requireHost } from "@/lib/host-session";
import styles from "@/app/host/host.module.scss";
import { ImportForm } from "@/app/host/import-form";

export default function CoursesPage() {
  return (
    <Page width="wide">
      <Stack gap="lg">
        <PageHeader title="Courses" />
        <Suspense fallback={<EmptyState>Checking your session…</EmptyState>}>
          <Courses />
        </Suspense>
      </Stack>
    </Page>
  );
}

async function Courses() {
  await requireHost();
  const courses = await listCourses();
  return (
    <section className={styles.section}>
      <Card>
        <ImportForm />
      </Card>
      {courses.length === 0 ? (
        <EmptyState>No Courses yet. Import one above.</EmptyState>
      ) : (
        courses.map((course) => <Course key={course.id} course={course} />)
      )}
    </section>
  );
}

const WORKSHOP_COLUMNS: Column<WorkshopOverview>[] = [
  { header: "Workshop", rowHeader: true, cell: (workshop) => workshopLabel(workshop.number, workshop.title) },
  { header: "Easy", kind: "number", cell: (workshop) => workshop.questions.easy },
  { header: "Medium", kind: "number", cell: (workshop) => workshop.questions.medium },
  { header: "Hard", kind: "number", cell: (workshop) => workshop.questions.hard },
];

function Course({ course }: { course: CourseOverview }) {
  return (
    <article data-testid="course" className={styles.section}>
      <h2 className={styles.sectionTitle}>{course.title}</h2>
      <DataTable
        rows={course.workshops}
        rowKey={(workshop) => workshop.id}
        empty="This Course has no Workshops."
        columns={WORKSHOP_COLUMNS}
      />
    </article>
  );
}
