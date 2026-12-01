import Link from "next/link";
import { Suspense } from "react";
import { Card } from "@/components/card";
import { ConfirmAction } from "@/components/confirm-action";
import { DataTable, type Column } from "@/components/data-table";
import { Page, PageHeader, Stack } from "@/components/page";
import { MasterclassStatus } from "@/components/pill";
import { EmptyState, Hint } from "@/components/text";
import { listCourses, type CourseOverview, type WorkshopOverview } from "@/lib/courses";
import { workshopLabel } from "@/lib/format";
import { deleteMasterclassConfirmation } from "@/lib/host-confirmations";
import { requireHost } from "@/lib/host-session";
import { listMasterclasses, type MasterclassOverview } from "@/lib/masterclasses";
import { deleteMasterclassAction } from "@/app/host/actions";
import { CreateMasterclassForm } from "@/app/host/create-masterclass-form";
import styles from "@/app/host/host.module.scss";
import { ImportForm } from "@/app/host/import-form";

export default function HostPage() {
  return (
    <Page width="wide">
      <Stack gap="lg">
        <PageHeader title="Back office" />
        <Suspense fallback={<EmptyState>Checking your session…</EmptyState>}>
          <BackOffice />
        </Suspense>
      </Stack>
    </Page>
  );
}

async function BackOffice() {
  await requireHost();
  const [courses, masterclasses] = await Promise.all([listCourses(), listMasterclasses()]);
  return (
    <>
      <section id="masterclasses" className={styles.section}>
        <h2 className={styles.sectionTitle}>Masterclasses</h2>
        <Card>
          {courses.length === 0 ? (
            <Hint>Import a Course first, then create a Masterclass for it.</Hint>
          ) : (
            <CreateMasterclassForm courses={courses.map(({ id, title }) => ({ id, title }))} />
          )}
        </Card>
        <Masterclasses masterclasses={masterclasses} />
      </section>
      <section id="courses" className={styles.section}>
        <h2 className={styles.sectionTitle}>Courses</h2>
        <Card>
          <ImportForm />
        </Card>
        {courses.length === 0 ? (
          <EmptyState>No Courses yet. Import one above.</EmptyState>
        ) : (
          courses.map((course) => <Course key={course.id} course={course} />)
        )}
      </section>
    </>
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
      <h3>{course.title}</h3>
      <DataTable
        rows={course.workshops}
        rowKey={(workshop) => workshop.id}
        empty="This Course has no Workshops."
        columns={WORKSHOP_COLUMNS}
      />
    </article>
  );
}

const MASTERCLASS_COLUMNS: Column<MasterclassOverview>[] = [
  { header: "Masterclass", rowHeader: true, cell: (masterclass) => masterclass.name },
  { header: "Course", cell: (masterclass) => masterclass.courseTitle },
  { header: "Status", cell: (masterclass) => <MasterclassStatus status={masterclass.status} /> },
  { header: "Join code", kind: "code", cell: (masterclass) => masterclass.joinCode },
  { header: "Participants", kind: "number", cell: (masterclass) => masterclass.participants },
  { header: "Links", cell: (masterclass) => <MasterclassLinks masterclass={masterclass} /> },
  { header: "Actions", srOnlyHeader: true, cell: (masterclass) => <DeleteMasterclass masterclass={masterclass} /> },
];

function Masterclasses({ masterclasses }: { masterclasses: MasterclassOverview[] }) {
  return (
    <DataTable
      testId="masterclasses"
      rows={masterclasses}
      rowKey={(masterclass) => masterclass.id}
      empty="No Masterclasses yet. Create one above."
      columns={MASTERCLASS_COLUMNS}
    />
  );
}

function MasterclassLinks({ masterclass }: { masterclass: MasterclassOverview }) {
  return (
    <span className={styles.links}>
      <Link href={`/host/masterclass/${masterclass.id}/live`}>Projector view</Link>
      {masterclass.status !== "Draft" && <Link href={`/host/masterclass/${masterclass.id}/results`}>Results</Link>}
    </span>
  );
}

// An Open Masterclass can't be deleted: its Actions cell stays blank.
function DeleteMasterclass({ masterclass }: { masterclass: MasterclassOverview }) {
  if (masterclass.status === "Open") return null;
  return (
    <ConfirmAction
      action={deleteMasterclassAction.bind(null, masterclass.id)}
      confirmation={deleteMasterclassConfirmation(masterclass.name, masterclass.status === "Closed")}
      label="Delete"
      pendingLabel="Deleting…"
      triggerAriaLabel={`Delete ${masterclass.name}`}
      triggerTestId="delete-masterclass"
      feedbackTestIds={{ refused: "delete-masterclass-problems" }}
    />
  );
}
