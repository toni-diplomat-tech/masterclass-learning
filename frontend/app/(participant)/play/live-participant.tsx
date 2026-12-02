"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ConnectionStatus } from "@/components/connection-status";
import { Eyebrow, Stack } from "@/components/page";
import { PhoneShell } from "@/components/phone-shell";
import { useCountdown } from "@/lib/countdown";
import { useLivePhone, type PhoneScreen, type QuestionStarted } from "@/lib/live-masterclass";
import styles from "@/app/participant.module.scss";
import { PhoneQuestion, PhoneRevealedQuestion } from "./phone-question";
import { QuestionMeta } from "./question-meta";
import { RankCard } from "./rank-card";
import { RecapLink } from "./recap-link";

/**
 * The phone follows the server: Waiting → Question → Answer locked → Revealed → … → Session over.
 * There is nowhere else to go. The hub knows the Participant by their HTTP-only cookie (same origin).
 * A running or revealed Question pins its meta row (progress, Workshop, Difficulty; the countdown while running,
 * the Participant's Points in the Session once revealed) above it.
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
 * Each screen as what stays in view above it (`pinned`: a Question's meta row, with its countdown while it
 * runs and the Participant's Points in the Session once revealed) and the `body` that scrolls under it. On reveal
 * the tiles' colours tell the result (the correct option green, the Participant's wrong pick still selected); its
 * words are for screen readers only.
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
            {screen.score && (
              <RankCard testId="my-score" points={screen.score.points} rank={screen.score.rank} of={screen.score.of} />
            )}
            {screen.recapLink && <RecapLink recapToken={recapToken} />}
          </>
        ),
      };
    case "question": {
      const { question, answerStatus } = screen;
      return {
        pinned: <RunningQuestionMeta question={question} serverNow={serverNow} />,
        body: (
          <PhoneQuestion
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
        ),
      };
    }
    case "revealed":
      return {
        pinned: <QuestionMeta question={screen.revealed} points={screen.score?.points} />,
        body: <PhoneRevealedQuestion revealed={screen.revealed} chosen={screen.chosen} result={screen.result.text} />,
      };
  }
}

// A component of its own so useCountdown, a hook, runs inside a component and not in viewOf().
function RunningQuestionMeta({ question, serverNow }: { question: QuestionStarted; serverNow: () => number }) {
  return <QuestionMeta question={question} countdown={useCountdown(question, serverNow)} />;
}
