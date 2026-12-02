import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { buttonClass } from "@/components/button";
import { Icon } from "@/components/icon";
import { OutcomeBar } from "@/components/outcome-bar";
import { Stack } from "@/components/page";
import { StatTile, StatTiles } from "@/components/stat-tiles";
import { EmptyState } from "@/components/text";
import { formatPercent, workshopLabel } from "@/lib/format";
import { requireHost } from "@/lib/host-session";
import { getMasterclass, type MasterclassOverview } from "@/lib/masterclasses";
import { getMasterclassResults } from "@/lib/results";
import { endedWorkshops, hardestWorkshop, resultsPage, type MasterclassResults } from "@/lib/results-view";
import { MasterclassHeader } from "../masterclass-header";
import { MasterclassPageSkeleton } from "../masterclass-page-skeleton";
import { AsOf } from "./as-of";
import { ResultsHeatmap } from "./results-heatmap";
import styles from "./results.module.scss";

export const metadata: Metadata = { title: "Results · Masterclass Quiz", robots: { index: false, follow: false } };

// Host-only, the Masterclass page's Results tab: a snapshot of the ended Sessions taken as the page loads. Four
// tiles, then "Accuracy by Workshop" (the Participant × Workshop heatmap), then one row per ended Session.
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
      <ResultsBody masterclass={masterclass} results={results} />
    </Stack>
  );
}

function ResultsBody({ masterclass, results }: { masterclass: MasterclassOverview; results: MasterclassResults }) {
  switch (resultsPage(results)) {
    case "none":
      return (
        <EmptyState testId="no-sessions" title="No Session ran in this Masterclass" icon="book">
          It was closed before its first Session.
        </EmptyState>
      );
    case "waiting":
      return (
        <EmptyState
          testId="no-sessions"
          title="Results appear after the first Session ends"
          icon="book"
          action={
            masterclass.status === "Open" ? (
              <Link href={`/host/masterclass/${masterclass.id}/live`} className={buttonClass({ variant: "secondary" })}>
                <Icon name="arrow-right" />
                Go to Live
              </Link>
            ) : undefined
          }
        />
      );
    case "results":
      return (
        <>
          <Tiles results={results} />
          <ResultsHeatmap
            masterclassId={masterclass.id}
            status={results.masterclassStatus}
            accuracy={results.accuracy}
            workshops={results.workshops}
            participants={results.participants}
            asOf={results.masterclassStatus === "Open" ? <AsOf iso={results.asOf} /> : undefined}
          />
          <Sessions results={results} />
        </>
      );
  }
}

// Participants; Sessions run of the Workshops; the group's Accuracy; the Hardest Workshop once there are two
// Sessions to compare.
function Tiles({ results }: { results: MasterclassResults }) {
  const ended = endedWorkshops(results.workshops).length;
  const hardest = hardestWorkshop(results.workshops);
  return (
    <StatTiles columns={4} label="Figures">
      <StatTile label="Participants" value={results.participants.length} />
      <StatTile label="Sessions run" value={`${ended} / ${results.workshops.length}`} meter={{ value: ended, max: results.workshops.length }} />
      <StatTile
        label="Accuracy"
        value={formatPercent(results.accuracy?.percent ?? null)}
        hint={results.accuracy ? `${results.accuracy.correct} of ${results.accuracy.total} Answers Correct` : undefined}
      />
      <StatTile
        label="Hardest Workshop"
        value={formatPercent(hardest?.accuracy.percent ?? null)}
        hint={hardest ? workshopLabel(hardest.workshop.number, hardest.workshop.title) : "Needs two Sessions to compare"}
      />
    </StatTiles>
  );
}

// One row per ended Session in Course order: its Workshop, group Accuracy, the outcome bar with its counts, how many
// attended of the Participants and how many had a Perfect score. One line from `lg`.
function Sessions({ results }: { results: MasterclassResults }) {
  const participants = results.participants.length;
  return (
    <section aria-labelledby="sessions" className={styles.section}>
      <h2 id="sessions">Sessions</h2>
      <ul className={styles.sessions}>
        {endedWorkshops(results.workshops).map(({ workshopId, number, title, session }) => (
          <li key={workshopId} className={styles.sessionRow}>
            <span className={styles.sessionTitle}>{workshopLabel(number, title)}</span>
            <span className={styles.sessionAccuracy}>
              {formatPercent(session.accuracy?.percent ?? null)}
              <span className={styles.hidden}> Accuracy</span>
            </span>
            {session.attended === 0 ? (
              <span className={styles.nobody}>Nobody took part</span>
            ) : (
              <OutcomeBar correct={session.correct} incorrect={session.incorrect} timedOut={session.timedOut} className={styles.sessionBar} />
            )}
            <span className={`${styles.sessionFact} ${styles.attended}`}>
              <b>
                {session.attended} of {participants}
              </b>{" "}
              attended
            </span>
            <span className={`${styles.sessionFact} ${styles.perfect}`}>
              <b>{session.perfectScores}</b> Perfect {session.perfectScores === 1 ? "score" : "scores"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
