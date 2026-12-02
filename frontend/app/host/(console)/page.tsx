import Link from "next/link";
import { Suspense } from "react";
import { Card } from "@/components/card";
import { ConfirmAction } from "@/components/confirm-action";
import { DataTable, type Column } from "@/components/data-table";
import { PageHeader, Stack } from "@/components/page";
import { MasterclassStatus } from "@/components/pill";
import { EmptyState, Hint } from "@/components/text";
import { listCourses } from "@/lib/courses";
import { deleteMasterclassConfirmation } from "@/lib/host-confirmations";
import { requireHost } from "@/lib/host-session";
import { listMasterclasses, type MasterclassOverview } from "@/lib/masterclasses";
import { deleteMasterclassAction } from "@/app/host/actions";
import { CreateMasterclassForm } from "@/app/host/create-masterclass-form";
import styles from "@/app/host/host.module.scss";

export default function MasterclassesPage() {
  return (
    <Stack gap="lg">
      <PageHeader title="Masterclasses" />
      <Suspense fallback={<EmptyState>Checking your session…</EmptyState>}>
        <MasterclassesSection />
      </Suspense>
    </Stack>
  );
}

async function MasterclassesSection() {
  await requireHost();
  const [courses, masterclasses] = await Promise.all([listCourses(), listMasterclasses()]);
  return (
    <section className={styles.section}>
      <Card>
        {courses.length === 0 ? (
          <Hint>
            <Link href="/host/courses">Import a Course</Link> first, then create a Masterclass for it.
          </Hint>
        ) : (
          <CreateMasterclassForm courses={courses.map(({ id, title }) => ({ id, title }))} />
        )}
      </Card>
      <Masterclasses masterclasses={masterclasses} />
    </section>
  );
}

const MASTERCLASS_COLUMNS: Column<MasterclassOverview>[] = [
  {
    header: "Masterclass",
    rowHeader: true,
    cell: (masterclass) => <Link href={`/host/masterclass/${masterclass.id}`}>{masterclass.name}</Link>,
  },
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
      icon="trash"
      pendingLabel="Deleting…"
      triggerAriaLabel={`Delete ${masterclass.name}`}
      triggerTestId="delete-masterclass"
      feedbackTestIds={{ refused: "delete-masterclass-problems" }}
    />
  );
}
