import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { buttonClass } from "@/components/button";
import { Notice } from "@/components/notice";
import { Stack } from "@/components/page";
import { StatTile, StatTiles } from "@/components/stat-tiles";
import { EmptyState } from "@/components/text";
import { listCourses } from "@/lib/courses";
import { requireHost } from "@/lib/host-session";
import { overviewSteps, START_SESSION_PARAM } from "@/lib/masterclass-page";
import { getMasterclass } from "@/lib/masterclasses";
import { MasterclassHeader } from "../masterclass-header";
import { MasterclassPageSkeleton } from "../masterclass-page-skeleton";
import { HostControl, HostControlScreen } from "./host-control";
import { RunSheet } from "./run-sheet";
import styles from "./live.module.scss";

export const metadata: Metadata = { title: "Live · Masterclass Quiz", robots: { index: false, follow: false } };

// A Masterclass's page on its Live tab: the Host control screen while it is Open. On a Draft it says "Not open
// yet" and leads to the Overview; once Closed the tab is disabled, but its address still shows the screen as it
// ended, without controls, pointing to Results.
export default function LivePage({ params, searchParams }: PageProps<"/host/masterclass/[id]/live">) {
  return (
    <Suspense fallback={<MasterclassPageSkeleton />}>
      <Live params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Live({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  await requireHost();
  const [masterclass, courses] = await Promise.all([getMasterclass(id), listCourses()]);
  if (!masterclass) notFound();
  const steps = overviewSteps(masterclass);
  // The Next Workshop's Questions per Difficulty, for its Difficulty mix (the Course has them).
  const nextQuestions =
    courses.find((course) => course.id === masterclass.courseId)?.workshops.find((workshop) => workshop.id === masterclass.nextWorkshopId)
      ?.questions ?? null;
  const header = <MasterclassHeader masterclass={masterclass} current="live" />;

  if (masterclass.status === "Draft") {
    return (
      <Stack gap="lg">
        {header}
        <EmptyState
          title="Not open yet"
          icon="lock"
          action={
            <Link href={`/host/masterclass/${masterclass.id}`} className={buttonClass({ variant: "secondary" })}>
              Go to Overview
            </Link>
          }
        >
          Open the Masterclass when the meeting starts, then run its Sessions from here.
        </EmptyState>
      </Stack>
    );
  }

  if (masterclass.status === "Closed") {
    return (
      <Stack gap="lg">
        {header}
        <div className={styles.screen}>
          <Notice
            tone="info"
            role="status"
            action={
              <Link href={`/host/masterclass/${masterclass.id}/results`} className={buttonClass()}>
                See Results
              </Link>
            }
          >
            Masterclass Closed. This is how it ended.
          </Notice>
          <div className={styles.split}>
            <RunSheet steps={steps} />
            <div className={styles.body}>
              <StatTiles columns={2} label="Now">
                <StatTile label="Participants" value={<span data-testid="participant-count">{masterclass.participants}</span>} />
                <StatTile label="Answered" value="–" />
              </StatTiles>
            </div>
          </div>
        </div>
      </Stack>
    );
  }

  const startOpen = (await searchParams)[START_SESSION_PARAM] === "1";
  return (
    <HostControl masterclassId={masterclass.id} initialParticipants={masterclass.participants}>
      <Stack gap="lg">
        {header}
        <HostControlScreen
          masterclassId={masterclass.id}
          steps={steps}
          nextQuestions={nextQuestions}
          lastMix={masterclass.lastMix}
          startOpen={startOpen}
        />
      </Stack>
    </HostControl>
  );
}
