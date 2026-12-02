"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { DataTable, type Column } from "@/components/data-table";
import { HeatCell, HeatLegend } from "@/components/heat-cell";
import { Icon } from "@/components/icon";
import { Segmented } from "@/components/segmented";
import type { MasterclassStatus } from "@/lib/domain";
import { MISSING, workshopLabel } from "@/lib/format";
import type { Accuracy } from "@/lib/masterclasses";
import {
  heatmapCell,
  parseResultsSort,
  RESULTS_SORTS,
  sortParticipants,
  type ResultsParticipant,
  type ResultsSort,
  type ResultsWorkshop,
} from "@/lib/results-view";
import styles from "./results.module.scss";

/**
 * "Accuracy by Workshop": the Participant × Workshop heatmap with its sort (kept in the address as `?sort=`) and
 * its key. Columns: rank and Nickname (fixed), Overall, each Workshop of the Masterclass, Points, Recap; a last
 * Group row holds each Workshop's Accuracy. Sorting happens here, on the snapshot the page loaded, so it never
 * reads the Results again.
 */
export function ResultsHeatmap({
  masterclassId,
  status,
  accuracy,
  workshops,
  participants,
  asOf,
}: {
  masterclassId: number;
  status: MasterclassStatus;
  accuracy: Accuracy | null;
  workshops: ResultsWorkshop[];
  participants: ResultsParticipant[];
  asOf?: ReactNode;
}) {
  const searchParams = useSearchParams();
  const sort = parseResultsSort(searchParams.get("sort"));
  const columns = useMemo(() => heatmapColumns(masterclassId, status, workshops, sort), [masterclassId, status, workshops, sort]);
  const rows = useMemo(() => sortParticipants(participants, sort), [participants, sort]);
  const footer = useMemo(() => groupRow(status, accuracy, workshops), [status, accuracy, workshops]);

  // Kept in the address without a navigation: replaceState keeps useSearchParams in step.
  const sortBy = (next: ResultsSort) => {
    const params = new URLSearchParams(searchParams);
    if (next === "leaderboard") params.delete("sort");
    else params.set("sort", next);
    const query = params.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  };

  return (
    <section aria-labelledby="heatmap" className={styles.section}>
      <div className={styles.sectionHead}>
        <div className={styles.sectionTitle}>
          <h2 id="heatmap">Accuracy by Workshop</h2>
          {asOf}
        </div>
        <Segmented label="Sort Participants by" name="sort" options={RESULTS_SORTS} value={sort} onChange={sortBy} />
      </div>
      <DataTable
        rows={rows}
        rowKey={(participant) => participant.participantId}
        columns={columns}
        footer={footer}
        sticky={{ label: "Accuracy per Participant and Workshop", id: "heatmap-table" }}
        empty="Nobody has joined."
      />
      <HeatLegend />
    </section>
  );
}

const hidden = (text: string) => <span className={styles.hidden}>{text}</span>;

function heatmapColumns(masterclassId: number, status: MasterclassStatus, workshops: ResultsWorkshop[], sort: ResultsSort): Column<ResultsParticipant>[] {
  return [
    {
      header: (
        <span className={styles.nameLine}>
          <span className={styles.rank} aria-hidden="true">
            #
          </span>
          Participant
        </span>
      ),
      rowHeader: true,
      sort: sort === "nickname" ? "ascending" : undefined,
      cell: (participant) => (
        <span className={styles.nameLine}>
          <span className={styles.rank}>
            {hidden("Rank ")}
            {participant.rank ?? MISSING}
          </span>
          {participant.nickname}
        </span>
      ),
    },
    {
      header: (
        <>
          Overall
          {hidden(" Accuracy")}
        </>
      ),
      kind: "cell",
      className: styles.overall,
      sort: sort === "accuracy" ? "ascending" : undefined,
      cell: (participant) => <HeatCell accuracy={participant.accuracy?.percent ?? null} none="No Accuracy yet" />,
    },
    ...workshops.map(
      (workshop): Column<ResultsParticipant> => ({
        header: <WorkshopHeader masterclassId={masterclassId} status={status} workshop={workshop} />,
        kind: "cell",
        className: styles.workshop,
        cell: (participant) => <WorkshopCell participant={participant} workshop={workshop} status={status} />,
      }),
    ),
    {
      header: "Points",
      kind: "number",
      className: styles.points,
      sort: sort === "leaderboard" ? "descending" : undefined,
      cell: (participant) => participant.points.toLocaleString("en"),
    },
    {
      header: "Recap",
      kind: "cell",
      className: styles.recap,
      cell: (participant) => (
        <a href={`/recap/${participant.recapToken}`} target="_blank" rel="noopener" className={styles.recapLink} title="Open Recap">
          <Icon name="file-text" />
          {hidden(`Recap of ${participant.nickname} (opens in a new tab)`)}
        </a>
      ),
    },
  ];
}

// The Group row: the group's Accuracy overall and per ended Session; "–" for one nobody attended or a Closed
// Masterclass never ran.
function groupRow(status: MasterclassStatus, accuracy: Accuracy | null, workshops: ResultsWorkshop[]): ReactNode[] {
  return [
    "Group",
    <HeatCell key="overall" accuracy={accuracy?.percent ?? null} none="No Accuracy yet" />,
    ...workshops.map((workshop) => {
      if (workshop.state === "Ended") {
        return <HeatCell key={workshop.workshopId} accuracy={workshop.session?.accuracy?.percent ?? null} none="Nobody attended" />;
      }
      if (status === "Closed") return <HeatCell key={workshop.workshopId} accuracy={null} none="Not run" />;
      return <span key={workshop.workshopId} />;
    }),
    <span key="points" />,
    <span key="recap" />,
  ];
}

// A Workshop's column header: its number and title (two lines at most, the whole title on hover), and why its
// column is empty: Running (a link to Live) or not run yet; "Not run" once Closed.
function WorkshopHeader({ masterclassId, status, workshop }: { masterclassId: number; status: MasterclassStatus; workshop: ResultsWorkshop }) {
  return (
    <span className={styles.workshopHead} title={workshopLabel(workshop.number, workshop.title)}>
      <span className={styles.workshopNumber}>{String(workshop.number).padStart(2, "0")}</span>
      <span className={styles.workshopTitle}>{workshop.title}</span>
      {workshop.state === "Running" && (
        <Link href={`/host/masterclass/${masterclassId}/live`} className={styles.running}>
          <span className={styles.runningDot} aria-hidden="true" />
          Running
        </Link>
      )}
      {workshop.state === "NotRun" && <span className={styles.workshopNote}>{status === "Closed" ? "Not run" : "Not run yet"}</span>}
    </span>
  );
}

function WorkshopCell({ participant, workshop, status }: { participant: ResultsParticipant; workshop: ResultsWorkshop; status: MasterclassStatus }) {
  const cell = heatmapCell(participant, workshop, status);
  switch (cell.kind) {
    case "empty":
      return hidden(cell.state === "Running" ? "Session running" : "Not run yet");
    case "notRun":
      return <HeatCell accuracy={null} none="Not run" />;
    case "notAttended":
      return <HeatCell accuracy={null} />;
    case "accuracy":
      return <HeatCell accuracy={cell.percent} perfect={cell.perfect} partOf={cell.partOf} />;
  }
}
