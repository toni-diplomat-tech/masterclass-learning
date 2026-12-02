"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LiveQuestionOptions, useCountdown } from "@/app/live-question";
import { RevealedQuestionOptions } from "@/app/revealed-question";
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

  const { pinned, body } = viewOf(screen, { masterclassName, recapToken, serverNow, onChoose: answer });

  return (
    <PhoneShell nickname={nickname} pinned={pinned}>
      <Stack gap="lg">
        {body}
        <ConnectionStatus connection={connection} variant="quiet" />
      </Stack>
    </PhoneShell>
  );
}

type ViewContext = {
  masterclassName: string;
  recapToken: string | null;
  serverNow: () => number;
  onChoose: (questionId: number, position: number) => Promise<void>;
};

/**
 * Each screen as what stays in view above it (`pinned`: a Question's meta row with its countdown; time is
 * up once it is revealed) and the `body` that scrolls under it.
 */
function viewOf(
  screen: PhoneScreen,
  { masterclassName, recapToken, serverNow, onChoose }: ViewContext,
): { pinned?: ReactNode; body: ReactNode } {
  switch (screen.kind) {
    case "waiting":
      return {
        body: (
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
        ),
      };
    case "question": {
      const { question, answerStatus } = screen;
      return {
        pinned: <RunningQuestionMeta question={question} serverNow={serverNow} />,
        body: (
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
        ),
      };
    }
    case "revealed":
      return {
        pinned: <QuestionMeta question={screen.revealed} countdown={{ phase: "timeUp", seconds: 0 }} />,
        body: (
          <>
            <section data-testid="revealed" className={quiz.question}>
              <p data-testid="my-result" className={`${quiz.result} ${RESULT_TONES[screen.result.tone]}`}>
                {screen.result.text}
              </p>
              <RevealedQuestionOptions revealed={screen.revealed} />
            </section>
            {screen.score && <MyScore score={screen.score} />}
          </>
        ),
      };
  }
}

// A component of its own so useCountdown, a hook, runs inside a component and not in viewOf().
function RunningQuestionMeta({ question, serverNow }: { question: QuestionStarted; serverNow: () => number }) {
  return <QuestionMeta question={question} countdown={useCountdown(question, serverNow)} />;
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
