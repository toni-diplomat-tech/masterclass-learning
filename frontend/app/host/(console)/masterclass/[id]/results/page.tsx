import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import styles from "@/app/host/host.module.scss";
import { DataTable, type Column } from "@/components/data-table";
import { Stack } from "@/components/page";
import { EmptyState } from "@/components/text";
import { formatPercent, workshopLabel } from "@/lib/format";
import { requireHost } from "@/lib/host-session";
import { getMasterclass } from "@/lib/masterclasses";
import { getMasterclassResults, type ParticipantResult, type QuestionResult, type SessionResults } from "@/lib/results";
import { MasterclassHeader } from "../masterclass-header";
import { MasterclassPageSkeleton } from "../masterclass-page-skeleton";

export const metadata: Metadata = { title: "Results · Masterclass Quiz", robots: { index: false, follow: false } };

// Host-only, the Masterclass page's Results tab: per-Session and per-Question results, and every
// Participant's Recap by Nickname. A Draft has none yet (the tab is disabled), so it says so.
export default function ResultsPage({ params }: PageProps<"/host/masterclass/[id]/results">) {
  return (
    <Suspense fallback={<MasterclassPageSkeleton />}>
      <Results params={params} />
    </Suspense>
  );
}

async function Results({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  await requireHost();
  const [masterclass, results] = await Promise.all([getMasterclass(id), getMasterclassResults(id)]);
  if (!masterclass || !results) notFound();

  return (
    <Stack gap="lg">
      <MasterclassHeader masterclass={masterclass} current="results" />
      <section className={styles.section}>
        <h2>Sessions</h2>
        {results.sessions.length === 0 ? (
          <EmptyState testId="no-sessions">No Session has run yet.</EmptyState>
        ) : (
          results.sessions.map((session) => <Session key={session.sessionId} session={session} />)
        )}
      </section>
      <Participants participants={results.participants} />
    </Stack>
  );
}

const QUESTION_COLUMNS: Column<QuestionResult>[] = [
  { header: "Question", rowHeader: true, cell: (question) => `Q${question.number} · ${question.difficulty} · ${question.text}` },
  { header: "Correct", kind: "number", cell: (question) => question.correct },
  { header: "Incorrect", kind: "number", cell: (question) => question.incorrect },
  { header: "Timed out", kind: "number", cell: (question) => question.timedOut },
  { header: "% correct", kind: "number", cell: (question) => formatPercent(question.percentCorrect) },
];

function Session({ session }: { session: SessionResults }) {
  return (
    <article data-testid="session-results" className={styles.section}>
      <h3>
        {workshopLabel(session.workshopNumber, session.workshopTitle)}
        {!session.ended && " (running)"}
      </h3>
      <DataTable
        rows={session.questions}
        rowKey={(question) => question.number}
        rowTestId="question-result"
        empty="No Question revealed yet."
        columns={QUESTION_COLUMNS}
      />
    </article>
  );
}

const PARTICIPANT_COLUMNS: Column<ParticipantResult>[] = [
  { header: "Nickname", rowHeader: true, cell: (participant) => <RecapLink participant={participant} /> },
  { header: "Points", kind: "number", cell: (participant) => participant.points },
];

function RecapLink({ participant }: { participant: ParticipantResult }) {
  return (
    <Link href={`/recap/${participant.recapToken}`} target="_blank">
      {participant.nickname}
    </Link>
  );
}

function Participants({ participants }: { participants: ParticipantResult[] }) {
  return (
    <section className={styles.section}>
      <h2>Participants</h2>
      <DataTable
        rows={participants}
        rowKey={(participant) => participant.participantId}
        rowTestId="participant-result"
        empty="Nobody has joined."
        emptyTestId="no-participants"
        columns={PARTICIPANT_COLUMNS}
      />
    </section>
  );
}
