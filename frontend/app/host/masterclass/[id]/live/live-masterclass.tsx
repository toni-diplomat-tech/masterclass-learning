"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LiveQuestion } from "@/app/live-question";
import { RevealedQuestion } from "@/app/revealed-question";
import { SessionLeaderboardTable } from "@/app/session-leaderboard";
import type { WorkshopOverview } from "@/lib/courses";
import { ConnectionStatus } from "@/components/connection-status";
import { useLiveProjector } from "@/lib/live-masterclass";
import styles from "./projector.module.scss";
import { ResumeButton } from "./resume-button";
import { StartSessionPanel } from "./start-session-panel";

/**
 * The projector of an Open Masterclass, following it live: the Join invitation (`children`), the live
 * number of Participants and the start-Session panel; then the running Question with its countdown and
 * answer count, its reveal, and so on until the Session ends, when the start-Session panel comes back for the
 * Next Workshop (`nextWorkshopId`, from the page, beside `workshopIdsWithSession`, the Workshops that have
 * had their Session). `closeControl` (Close Masterclass) sits at the bottom between Sessions.
 */
export function LiveMasterclass({
  masterclassId,
  initialParticipants,
  workshops,
  nextWorkshopId,
  workshopIdsWithSession,
  closeControl,
  children,
}: {
  masterclassId: number;
  initialParticipants: number;
  workshops: WorkshopOverview[];
  nextWorkshopId: number | null;
  workshopIdsWithSession: number[];
  closeControl: ReactNode;
  children: ReactNode;
}) {
  const { screen, connection, refresh, serverNow, startSession, resume } = useLiveProjector(masterclassId, initialParticipants);
  const router = useRouter();

  // Closed (e.g. from another tab): the page renders again as the closed projector. A Session has started
  // (here or in another tab): it renders again with the Next Workshop moved on.
  useEffect(() => {
    if (refresh) router.refresh();
  }, [refresh, router]);

  const status = <ConnectionStatus connection={connection} variant="banner" />;
  const participantCount = (
    <div className={screen.kind !== "betweenSessions" ? styles.compact : undefined}>
      <p className={styles.count}>
        <span data-testid="participant-count" className={styles.countNumber}>
          {screen.participants}
        </span>{" "}
        <span className={styles.countLabel}>{screen.participants === 1 ? "Participant" : "Participants"} joined</span>
      </p>
    </div>
  );

  if (screen.kind === "question") {
    return (
      <>
        {status}
        <LiveQuestion
          question={screen.question}
          serverNow={serverNow}
          large
          footer={
            <p data-testid="answer-count" className={styles.answerCount}>
              {screen.answered}
              {screen.of !== null && ` of ${screen.of}`} answered
            </p>
          }
        />
        <div className={styles.controls}>
          {participantCount}
          <ResumeButton onResume={resume} />
        </div>
      </>
    );
  }

  if (screen.kind === "revealed") {
    return (
      <>
        {status}
        <RevealedQuestion revealed={screen.revealed} large />
        <SessionLeaderboardTable leaderboard={screen.leaderboard} />
        <div className={styles.controls}>
          {participantCount}
          <ResumeButton onResume={resume} />
        </div>
      </>
    );
  }

  return (
    <>
      {status}
      {screen.sessionOver && (
        <>
          <h2 data-testid="session-over" className={styles.sessionOver}>
            Session over
          </h2>
          <SessionLeaderboardTable leaderboard={screen.leaderboard} />
        </>
      )}
      {children}
      {participantCount}
      <StartSessionPanel
        key={nextWorkshopId}
        workshops={workshops}
        nextWorkshopId={nextWorkshopId}
        workshopIdsWithSession={workshopIdsWithSession}
        onStart={startSession}
      />
      {closeControl}
    </>
  );
}
