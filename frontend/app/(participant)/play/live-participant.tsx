"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LiveQuestionOptions, useCountdown } from "@/app/live-question";
import { RevealedQuestion } from "@/app/revealed-question";
import { ConnectionStatus } from "@/components/connection-status";
import { Eyebrow, Stack } from "@/components/page";
import { PhoneShell } from "@/components/phone-shell";
import { useLivePhone, type PhoneScreen, type QuestionStarted, type Score } from "@/lib/live-masterclass";
import quiz from "@/app/quiz.module.scss";
import styles from "@/app/participant.module.scss";
import { QuestionMeta } from "./question-meta";
import { RankCard } from "./rank-card";
import { RecapLink } from "./recap-link";

const RESULT_TONES = { correct: quiz.resultCorrect, wrong: quiz.resultWrong, note: quiz.resultNote };

/**
 * The phone follows the server: Waiting → Question → Answer locked → Revealed → … → Session over.
 * There is nowhere else to go. The hub knows the Participant by their HTTP-only cookie (same origin).
 * A running or revealed Question pins its meta row (progress, Workshop, Difficulty, countdown) above it.
 */
export function LiveParticipant({
  masterclassId,
  masterclassName,
  nickname,
  recapToken,
}: {
  masterclassId: number;
  masterclassName: string;
  nickname: string;
  recapToken: string | null;
}) {
  const { screen, connection, refresh, serverNow, answer } = useLivePhone(masterclassId);
  const router = useRouter();

  // Masterclass Closed (by the Host, or as the last Workshop's Session ended): the page renders again as
  // the Masterclass Closed screen, with the Participant's rank on the Masterclass leaderboard and the Recap link.
  useEffect(() => {
    if (refresh) router.refresh();
  }, [refresh, router]);

  return (
    <PhoneShell nickname={nickname} pinned={pinnedFor(screen, serverNow)}>
      <Stack gap="lg">
        <Screen screen={screen} masterclassName={masterclassName} recapToken={recapToken} onChoose={answer} />
        <ConnectionStatus connection={connection} variant="quiet" />
      </Stack>
    </PhoneShell>
  );
}

/** What stays in view above a Question: its meta row with the countdown (time is up once it is revealed). */
function pinnedFor(screen: PhoneScreen, serverNow: () => number): ReactNode {
  switch (screen.kind) {
    case "question":
      return <RunningQuestionMeta question={screen.question} serverNow={serverNow} />;
    case "revealed":
      return <QuestionMeta question={screen.revealed} countdown={{ phase: "timeUp", seconds: 0 }} />;
    default:
      return undefined;
  }
}

function RunningQuestionMeta({ question, serverNow }: { question: QuestionStarted; serverNow: () => number }) {
  return <QuestionMeta question={question} countdown={useCountdown(question, serverNow)} />;
}

function Screen({
  screen,
  masterclassName,
  recapToken,
  onChoose,
}: {
  screen: PhoneScreen;
  masterclassName: string;
  recapToken: string | null;
  onChoose: (questionId: number, position: number) => Promise<void>;
}) {
  switch (screen.kind) {
    case "waiting":
      return (
        <>
          <section data-testid={screen.sessionOver ? "session-over" : undefined} className={styles.waiting}>
            <Eyebrow>{masterclassName}</Eyebrow>
            {screen.sessionOver && <h2>Session over</h2>}
            <span className={styles.dots} aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <p data-testid="waiting">Waiting for the Host to start the next Session…</p>
          </section>
          {screen.score && <MyScore score={screen.score} />}
          {screen.recapLink && <RecapLink recapToken={recapToken} />}
        </>
      );
    case "question": {
      const { question, answerStatus } = screen;
      return (
        <section data-testid="question" className={quiz.question}>
          <LiveQuestionOptions
            question={question}
            chosen={screen.chosen}
            locked={!screen.canAnswer}
            onChoose={(position) => void onChoose(question.questionId, position)}
            footer={
              answerStatus && (
                <p
                  data-testid={answerStatus.locked ? "answer-locked" : "answer-status"}
                  className={answerStatus.locked ? styles.locked : undefined}
                >
                  {answerStatus.text}
                </p>
              )
            }
          />
        </section>
      );
    }
    case "revealed":
      return (
        <>
          <RevealedQuestion revealed={screen.revealed} chips={false}>
            <p data-testid="my-result" className={`${quiz.result} ${RESULT_TONES[screen.result.tone]}`}>
              {screen.result.text}
            </p>
          </RevealedQuestion>
          {screen.score && <MyScore score={screen.score} />}
        </>
      );
  }
}

/** The Participant's score: after a reveal, the Question's points and the Session total; once final, the total and rank. */
function MyScore({ score }: { score: Score }): ReactNode {
  if (score.final) return <RankCard testId="my-score" points={score.points} rank={score.rank} of={score.of} />;
  return (
    <p data-testid="my-score" className={styles.scoreLine}>
      +{score.questionPoints} points · {score.points} in this Session
    </p>
  );
}
