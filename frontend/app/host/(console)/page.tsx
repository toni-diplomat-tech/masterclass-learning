import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { DataTable, type Column } from "@/components/data-table";
import { LocalDate } from "@/components/local-date";
import { PageHeader, Stack } from "@/components/page";
import { MasterclassStatus } from "@/components/pill";
import { SegmentedProgress } from "@/components/segmented-progress";
import { Skeleton } from "@/components/skeleton";
import { EmptyState } from "@/components/text";
import { listCourses } from "@/lib/courses";
import { formatPercent } from "@/lib/format";
import { requireHost } from "@/lib/host-session";
import { masterclassHref, sessionCount } from "@/lib/masterclass-page";
import { listMasterclasses, type MasterclassOverview } from "@/lib/masterclasses";
import { NewMasterclass, type CourseChoice } from "./new-masterclass";
import { TryAgain } from "./try-again";
import styles from "./masterclasses.module.scss";

const TITLE = "Masterclasses";
const DESCRIPTION = "Every group you teach a Course to.";

// The Masterclasses list: one dense row each, opening on Live when Open and on Overview otherwise, with
// New Masterclass in the header (or, with none yet, in the empty state).
export default function MasterclassesPage() {
  return (
    <Suspense fallback={<MasterclassesSkeleton />}>
      <Masterclasses />
    </Suspense>
  );
}

function MasterclassesSkeleton() {
  return (
    <Stack gap="lg">
      <PageHeader title={TITLE} description={DESCRIPTION} />
      <Skeleton kind="table" count={5} />
    </Stack>
  );
}

async function Masterclasses() {
  let masterclasses: MasterclassOverview[];
  let courses: CourseChoice[];
  try {
    await requireHost();
    const [listed, allCourses] = await Promise.all([listMasterclasses(), listCourses()]);
    masterclasses = listed;
    courses = allCourses.map(({ id, title }) => ({ id, title }));
  } catch (error) {
    unstable_rethrow(error); // An ended login redirects to the login page.
    return (
      <Stack gap="lg">
        <PageHeader title={TITLE} description={DESCRIPTION} />
        <EmptyState tone="error" icon="error" title="The Masterclasses could not be loaded" action={<TryAgain />}>
          The server may be busy or out of reach.
        </EmptyState>
      </Stack>
    );
  }

  if (masterclasses.length === 0) {
    return (
      <Stack gap="lg">
        <PageHeader title={TITLE} description={DESCRIPTION} />
        <EmptyState title="No Masterclasses yet" icon="monitor" action={<NewMasterclass courses={courses} />}>
          A Masterclass is one group taught a Course in one meeting.
        </EmptyState>
      </Stack>
    );
  }
  return (
    <Stack gap="lg">
      <PageHeader title={TITLE} description={DESCRIPTION} actions={<NewMasterclass courses={courses} />} />
      <DataTable testId="masterclasses" rows={masterclasses} rowKey={(masterclass) => masterclass.id} empty={null} columns={COLUMNS} />
    </Stack>
  );
}

const COLUMNS: Column<MasterclassOverview>[] = [
  {
    header: "Masterclass",
    rowHeader: true,
    cell: (masterclass) => (
      <span className={styles.name}>
        <Link href={masterclassHref(masterclass)}>{masterclass.name}</Link>
        <span className={styles.course}>{masterclass.courseTitle}</span>
      </span>
    ),
  },
  { header: "Status", cell: (masterclass) => <MasterclassStatus status={masterclass.status} /> },
  { header: "Workshops", cell: (masterclass) => <WorkshopProgress masterclass={masterclass} /> },
  { header: "Participants", kind: "number", cell: (masterclass) => masterclass.participants },
  { header: "Accuracy", kind: "number", cell: (masterclass) => formatPercent(masterclass.accuracy?.percent ?? null) },
  {
    header: "Created",
    cell: (masterclass) => (
      <span className={styles.date}>
        <LocalDate iso={masterclass.createdAt} />
      </span>
    ),
  },
];

// The Workshops as segments, one per Workshop of the Masterclass, done once its Session ran, with "5 / 7".
function WorkshopProgress({ masterclass }: { masterclass: MasterclassOverview }) {
  const { held, of } = sessionCount(masterclass);
  return (
    <span className={styles.progress}>
      <SegmentedProgress value={held} max={of} label={`${held} of ${of} Workshops had their Session`} showCount />
    </span>
  );
}
