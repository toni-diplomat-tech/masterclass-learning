"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ConnectionStatus } from "@/components/connection-status";
import { Countdown } from "@/components/countdown";
import { Meter } from "@/components/meter";
import { OptionTile, OptionTiles } from "@/components/option-tile";
import { useCountdown } from "@/lib/countdown";
import { workshopLabel } from "@/lib/format";
import { keepScreenAwake } from "@/lib/wake-lock";
import {
  useLiveProjectorScreen,
  type NextWorkshop,
  type ProjectorStage,
  type QuestionRevealed,
  type QuestionStarted,
  type SessionLeaderboard,
} from "@/lib/live-masterclass";
import { SideBoard } from "./boards";
import { useFitStep } from "./use-fit-step";
import { CornerCode, LoadingScreen, MasterclassTitle, ProjectorFrame } from "./frame";
import styles from "./projector-screen.module.scss";

/** The Open Masterclass the Projector screen follows, and how phones join it. */
export type OpenMasterclass = {
  id: number;
  name: string;
  courseTitle: string;
  participants: number;
  joinCode: string;
  joinUrl: string;
  /** The address to type, without the scheme or the code. */
  address: string;
  qrSvg: string;
};

/**
 * The Projector screen of an Open Masterclass, following it live with no controls: the Join invitation
 * before the first Session and between Sessions, the running Question with its countdown and answer count,
 * its Question Reveal beside the Session leaderboard. Once the Masterclass closes the page renders again
 * (the Masterclass leaderboard); nothing else renders it again.
 */
export function LiveProjectorScreen({ masterclass }: { masterclass: OpenMasterclass }) {
  const { stage, connection, refresh, serverNow, announcement } = useLiveProjectorScreen(masterclass.id, masterclass.participants);
  const router = useRouter();

  useEffect(() => {
    if (refresh) router.refresh();
  }, [refresh, router]);

  // The display must not sleep during a talk: a wake lock while Open and visible, released once Closed.
  useEffect(() => (refresh ? undefined : keepScreenAwake({ navigator, document })), [refresh]);

  if (stage.kind === "loading") return <LoadingScreen />;

  const place =
    stage.kind === "question" ? (
      <QuestionPlace question={stage.question} />
    ) : stage.kind === "revealed" ? (
      <QuestionPlace question={stage.revealed} />
    ) : (
      <MasterclassTitle name={masterclass.name} courseTitle={masterclass.courseTitle} />
    );

  return (
    <ProjectorFrame
      head={
        <>
          {place}
          <CornerCode address={masterclass.address} joinCode={masterclass.joinCode} />
        </>
      }
      strip={<ConnectionStatus connection={connection} variant="pill" />}
      announcement={announcement}
    >
      <Stage stage={stage} masterclass={masterclass} serverNow={serverNow} />
    </ProjectorFrame>
  );
}

function Stage({
  stage,
  masterclass,
  serverNow,
}: {
  stage: Exclude<ProjectorStage, { kind: "loading" }>;
  masterclass: OpenMasterclass;
  serverNow: () => number;
}) {
  switch (stage.kind) {
    case "beforeFirstSession":
      return (
        <div className={styles.full}>
          <Invitation masterclass={masterclass} participants={stage.participants}>
            <NextUp label="First up" workshop={stage.nextWorkshop} />
          </Invitation>
        </div>
      );
    // The same box for a Question and its Question Reveal (the same component at the same place, with one
    // key), so its text keeps its fit step and nothing on the stage moves at the reveal.
    case "question":
      return (
        <div className={styles.split}>
          <QuestionOnStage key={questionKey(stage.question)} question={stage.question} />
          <aside className={`${styles.side} ${styles.clock}`}>
            <QuestionCountdown question={stage.question} serverNow={serverNow} />
            <Answered answered={stage.answered} of={stage.of ?? stage.participants} />
          </aside>
        </div>
      );
    case "revealed":
      return (
        <div className={styles.split}>
          <QuestionOnStage key={questionKey(stage.revealed)} question={stage.revealed} revealed={stage.revealed} />
          <aside className={styles.side}>
            <h2>Session leaderboard</h2>
            {stage.leaderboard && <SideBoard rows={stage.leaderboard.entries} />}
            <p className={styles.outcome}>
              {stage.revealed.answered} answered · {stage.revealed.timedOut} Timed out
            </p>
          </aside>
        </div>
      );
    case "betweenSessions":
      // Until the Host can hide it (#107), the Join invitation shows after every Session, beside its board.
      return (
        <div className={styles.split}>
          <Invitation masterclass={masterclass} participants={stage.participants} beside>
            <NextUp label="Next Workshop" workshop={stage.nextWorkshop} />
          </Invitation>
          <SessionOver leaderboard={stage.leaderboard} />
        </div>
      );
  }
}

/** During a Session, the header's left side: `01 Unit tests`, `Question 3 of 8`, Difficulty. */
function QuestionPlace({ question }: { question: QuestionStarted | QuestionRevealed }) {
  return (
    <p className={styles.place}>
      <b>{workshopLabel(question.workshopNumber, question.workshopTitle)}</b>
      <span>
        Question {question.number} of {question.questionCount}
      </span>
      <span>{question.difficulty}</span>
    </p>
  );
}

function Invitation({
  masterclass,
  participants,
  beside = false,
  children,
}: {
  masterclass: OpenMasterclass;
  participants: number;
  beside?: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-label="Join invitation" className={beside ? `${styles.invitation} ${styles.beside}` : styles.invitation}>
      <div className={styles.inviteText}>
        <p className={styles.joinAt}>
          Scan, or go to <b>{masterclass.address}</b> and enter
        </p>
        <p data-testid="join-code" className={styles.joinCode}>
          {masterclass.joinCode}
        </p>
        <p className={styles.joined}>
          <b data-testid="participant-count">{participants}</b> {participants === 1 ? "Participant" : "Participants"} joined
        </p>
        {children}
      </div>
      <div className={styles.qrPlace}>
        <div
          data-testid="join-qr-code"
          role="img"
          aria-label={`QR code to join: ${masterclass.joinUrl}`}
          className={styles.qr}
          dangerouslySetInnerHTML={{ __html: masterclass.qrSvg }}
        />
      </div>
    </section>
  );
}

function NextUp({ label, workshop }: { label: string; workshop: NextWorkshop | null }) {
  if (!workshop) return null;
  return (
    <p className={styles.next}>
      {label}: <b>{workshopLabel(workshop.number, workshop.title)}</b>
    </p>
  );
}

const questionKey = (question: QuestionStarted | QuestionRevealed) => `${question.sessionId}-${question.number}`;

// The Question's text and options, in the same box running and revealed: the count's room is there from the
// start, so nothing moves at the Question Reveal. Text and options shrink together to the largest fit step.
function QuestionOnStage({ question, revealed }: { question: QuestionStarted | QuestionRevealed; revealed?: QuestionRevealed }) {
  const box = useFitStep<HTMLElement>();
  return (
    <section ref={box} data-testid={revealed ? "revealed" : "question"} className={styles.question}>
      <h1 data-testid={revealed ? undefined : "question-text"} className={styles.questionText}>
        {question.text}
      </h1>
      <OptionTiles>
        {revealed
          ? revealed.options.map((option) => {
              const correct = option.position === revealed.correctOption;
              return (
                <OptionTile
                  key={option.position}
                  testId="revealed-option"
                  correct={correct}
                  position={option.position}
                  state={correct ? "correct" : "wrong"}
                  count={option.answers}
                  of={revealed.answered}
                >
                  {option.text}
                </OptionTile>
              );
            })
          : question.options.map((option) => (
              <OptionTile key={option.position} testId="option" position={option.position} state="idle" count={null}>
                {option.text}
              </OptionTile>
            ))}
      </OptionTiles>
    </section>
  );
}

// A big ring that empties as time runs out; not a live region here (one polite status says the changes).
function QuestionCountdown({ question, serverNow }: { question: QuestionStarted; serverNow: () => number }) {
  const countdown = useCountdown(question, serverNow);
  const limitSeconds = Math.round((Date.parse(question.deadline) - Date.parse(question.startedAt)) / 1000);
  return <Countdown testId="countdown" state={countdown} limitSeconds={limitSeconds} announce={false} />;
}

function Answered({ answered, of }: { answered: number; of: number }) {
  return (
    <div className={styles.answered}>
      <p data-testid="answer-count">
        <b>{answered}</b> of {of} answered
      </p>
      <Meter value={answered} max={of} className={styles.meter} />
    </div>
  );
}

// The side column between Sessions: the ended Session's leaderboard, top 5.
function SessionOver({ leaderboard }: { leaderboard: SessionLeaderboard | null }) {
  return (
    <aside data-testid="session-leaderboard" className={styles.side}>
      <h2>Session leaderboard</h2>
      {leaderboard && (
        <>
          <p className={styles.sideSub}>{workshopLabel(leaderboard.workshopNumber, leaderboard.workshopTitle)}</p>
          <SideBoard rows={leaderboard.entries} />
          {leaderboard.entries.length > 0 && <p className={styles.outcome}>Your place is on your phone</p>}
        </>
      )}
    </aside>
  );
}
