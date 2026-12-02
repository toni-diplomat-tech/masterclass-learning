import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { closeMasterclassAction } from "@/app/host/actions";
import { ConfirmAction } from "@/components/confirm-action";
import { Eyebrow, Page } from "@/components/page";
import { EmptyState } from "@/components/text";
import { listCourses } from "@/lib/courses";
import { CLOSE_MASTERCLASS } from "@/lib/host-confirmations";
import { requireHost } from "@/lib/host-session";
import { getMasterclass, getMasterclassLeaderboard, type MasterclassOverview } from "@/lib/masterclasses";
import { joinLink } from "../join-link";
import { LiveMasterclass } from "./live-masterclass";
import { MasterclassLeaderboardTable } from "./masterclass-leaderboard";
import { OpenMasterclassForm } from "./open-masterclass-form";
import styles from "./projector.module.scss";

export const metadata: Metadata = { title: "Projector · Masterclass Quiz" };

export default function ProjectorPage({ params }: PageProps<"/host/masterclass/[id]/live">) {
  return (
    <Page width="projector" center>
      <Suspense fallback={<EmptyState>Loading…</EmptyState>}>
        <Projector params={params} />
      </Suspense>
    </Page>
  );
}

async function Projector({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  await requireHost();
  const masterclass = await getMasterclass(id);
  if (!masterclass) notFound();

  return (
    <>
      <div className={styles.top}>
        <nav className={styles.nav}>
          <Link href="/host">← Masterclasses</Link>
          {masterclass.status !== "Draft" && (
            <Link href={`/host/masterclass/${masterclass.id}/results`} data-testid="results-link">
              Results
            </Link>
          )}
          {masterclass.status !== "Draft" && (
            // One named window per Masterclass: clicking again brings back the same Projector screen.
            <a href={`/host/masterclass/${masterclass.id}/projector`} target={`projector-${masterclass.id}`}>
              Projector screen
            </a>
          )}
        </nav>
        <Eyebrow>{masterclass.courseTitle}</Eyebrow>
      </div>
      <div className={styles.screen}>
        <h1 className={styles.title}>{masterclass.name}</h1>
        {masterclass.status === "Draft" && <OpenMasterclassForm masterclassId={masterclass.id} />}
        {masterclass.status === "Open" && <OpenProjector masterclass={masterclass} />}
        {masterclass.status === "Closed" && <ClosedProjector masterclass={masterclass} />}
      </div>
    </>
  );
}

// The end of the meeting: the Masterclass leaderboard over all Sessions.
async function ClosedProjector({ masterclass }: { masterclass: MasterclassOverview }) {
  const leaderboard = await getMasterclassLeaderboard(masterclass.id);
  return (
    <>
      <EmptyState>This Masterclass is closed.</EmptyState>
      {leaderboard && <MasterclassLeaderboardTable leaderboard={leaderboard} />}
    </>
  );
}

// The live part: Join invitation and count, start-Session panel for the Next Workshop, Questions.
async function OpenProjector({ masterclass }: { masterclass: MasterclassOverview }) {
  const course = (await listCourses()).find((c) => c.id === masterclass.courseId);
  return (
    <LiveMasterclass
      masterclassId={masterclass.id}
      initialParticipants={masterclass.participants}
      workshops={course?.workshops ?? []}
      nextWorkshopId={masterclass.nextWorkshopId}
      workshopIdsWithSession={masterclass.workshopIdsWithSession}
      closeControl={
        <div className={styles.closeControl}>
          <ConfirmAction
            action={closeMasterclassAction.bind(null, masterclass.id)}
            confirmation={CLOSE_MASTERCLASS}
            label="Close Masterclass"
            icon="power"
            pendingLabel="Closing…"
            triggerTestId="close-masterclass"
            feedbackTestIds={{ refused: "close-masterclass-problems" }}
          />
        </div>
      }
    >
      <JoinInvitation masterclass={masterclass} />
    </LiveMasterclass>
  );
}

async function JoinInvitation({ masterclass }: { masterclass: MasterclassOverview }) {
  const { url: joinUrl, address, qrSvg } = await joinLink(masterclass.joinCode ?? "");

  return (
    <section className={styles.invite}>
      <div>
        <p className={styles.joinAt}>
          Join at <strong className={styles.joinHost}>{address}</strong> with the code
        </p>
        <p data-testid="join-code" className={styles.joinCode}>
          {masterclass.joinCode}
        </p>
      </div>
      <div
        data-testid="join-qr-code"
        role="img"
        aria-label={`QR code to join: ${joinUrl}`}
        className={styles.qr}
        dangerouslySetInnerHTML={{ __html: qrSvg }}
      />
    </section>
  );
}
