"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LiveQuestion } from "@/app/live-question";
import { RevealedQuestion } from "@/app/revealed-question";
import { ConnectionStatus } from "@/components/connection-status";
import { Stack } from "@/components/page";
import { useLivePhone, type PhoneScreen, type Score } from "@/lib/live-masterclass";
import quiz from "@/app/quiz.module.scss";
import styles from "@/app/participant.module.scss";
import { RankCard } from "./rank-card";
import { RecapLink } from "./recap-link";

const RESULT_TONES = { correct: quiz.resultCorrect, wrong: quiz.resultWrong, note: quiz.resultNote };

/**
 * The phone follows the server: Waiting → Question → Answer locked → Revealed → … → Session over.
 * There is nowhere else to go. The hub knows the Participant by their HTTP-only cookie (same origin).
 */
export function LiveParticipant({ masterclassId, recapToken }: { masterclassId: number; recapToken: string | null }) {
  const { screen, connection, refresh, serverNow, answer } = useLivePhone(masterclassId);
  const router = useRouter();

  // Masterclass Closed (by the Host, or as the last Workshop's Session ended): the page renders again as
  // the Masterclass Closed screen, with the Participant's rank on the Masterclass leaderboard and the Recap link.
  useEffect(() => {
    if (refresh) router.refresh();
  }, [refresh, router]);

  return (
    <Stack gap="lg">
      <Screen screen={screen} recapToken={recapToken} serverNow={serverNow} onChoose={answer} />
      <ConnectionStatus connection={connection} variant="quiet" />
    </Stack>
  );
}

function Screen({
  screen,
  recapToken,
  serverNow,
  onChoose,
}: {
  screen: PhoneScreen;
  recapToken: string | null;
  serverNow: () => number;
  onChoose: (questionId: number, position: number) => Promise<void>;
}) {
  switch (screen.kind) {
    case "waiting":
      return (
        <>
          <section data-testid={screen.sessionOver ? "session-over" : undefined} className={styles.waiting}>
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
        <LiveQuestion
          question={question}
          serverNow={serverNow}
          chosen={screen.chosen}
          locked={!screen.canAnswer}
          onChoose={(position) => void onChoose(question.questionId, position)}
          footer={
            answerStatus && (
              <p data-testid={answerStatus.locked ? "answer-locked" : "answer-status"} className={answerStatus.locked ? styles.locked : undefined}>
                {answerStatus.text}
              </p>
            )
          }
        />
      );
    }
    case "revealed":
      return (
        <>
          <RevealedQuestion revealed={screen.revealed}>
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
