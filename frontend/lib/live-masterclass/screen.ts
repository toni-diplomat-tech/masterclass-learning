import { resultOf, type Answer } from "./merge";
import type { AnswerResult, LiveSession, MyResult, PhoneScreen, ProjectorScreen, RecapView, Score, SessionLeaderboard } from "./types";

// What each screen shows for where the Session stands: the one place that turns the Session's step, this
// phone's Answer and the leaderboard into a screen with its copy.

/**
 * Where a screen stands: its Session, that Session's leaderboard, whether it follows live updates and
 * whether the running Question's deadline has passed on the server's clock.
 */
export type Shown = { session: LiveSession; leaderboard: SessionLeaderboard | null; live: boolean; timeUp: boolean };

const REFUSALS: Partial<Record<AnswerResult, string>> = {
  TooLate: "Too late: time ran out before your Answer arrived.",
  JoinedAfterStart: "You joined during this Question. The next one is yours.",
};

const RESULTS: Record<MyResult, PhoneScreen & { kind: "revealed" } extends { result: infer R } ? R : never> = {
  Correct: { text: "Correct", tone: "correct" },
  Incorrect: { text: "Incorrect", tone: "wrong" },
  TimedOut: { text: "Timed out", tone: "wrong" },
  JoinedAfterStart: { text: "You joined during this Question.", tone: "note" },
  // Answered earlier (e.g. before a reload): this tap isn't necessarily the option that counts.
  AlreadyAnswered: { text: "Your earlier Answer counts.", tone: "note" },
};

/** The phone's screen, given its Answer to the shown Question (null: none) and who the Participant is. */
export function phoneScreen({ session, leaderboard, live, timeUp }: Shown, answer: Answer | null, participantId: number | null): PhoneScreen {
  const score = (final: boolean) => scoreOf(leaderboard, participantId, final);
  switch (session.step) {
    case "waiting":
      return { kind: "waiting", sessionOver: false, score: null, recapLink: false };
    case "ended":
      return { kind: "waiting", sessionOver: true, score: score(true), recapLink: true };
    case "question":
      return {
        kind: "question",
        question: session.question,
        chosen: answer?.option ?? null,
        canAnswer: live && !timeUp && answer === null,
        answerStatus: answer && answerStatus(answer),
      };
    case "revealed": {
      const result = resultOf(session.revealed, answer);
      // Only an Answer that got an outcome marks its option: an AlreadyAnswered tap isn't necessarily the one that counts.
      const chosen = result === "Correct" || result === "Incorrect" ? (answer?.option ?? null) : null;
      return { kind: "revealed", revealed: session.revealed, chosen, result: RESULTS[result], score: score(false) };
    }
  }
}

/** The projector's screen, with the number of Participants who joined. */
export function projectorScreen({ session, leaderboard }: Shown, participants: number): ProjectorScreen {
  switch (session.step) {
    case "waiting":
      return { kind: "betweenSessions", participants, sessionOver: false, leaderboard: null };
    case "ended":
      return { kind: "betweenSessions", participants, sessionOver: true, leaderboard };
    case "question":
      return {
        kind: "question",
        question: session.question,
        answered: session.count?.answered ?? 0,
        of: session.count?.participants ?? null,
        participants,
      };
    case "revealed":
      return { kind: "revealed", revealed: session.revealed, leaderboard, participants };
  }
}

/** The projector's page renders again once closed, and once per Session started (keyed by the running Session). */
export function projectorRefresh(session: LiveSession, closed: boolean): string | null {
  if (closed) return "closed";
  if (session.step === "question") return `session ${session.question.sessionId}`;
  if (session.step === "revealed") return `session ${session.revealed.sessionId}`;
  return null;
}

export function recapFollowUp(session: LiveSession, closed: boolean): RecapView["followUp"] {
  if (closed) return "refresh";
  return session.step === "question" || session.step === "revealed" ? "play" : null;
}

function answerStatus({ status, result }: Answer): { text: string; locked: boolean } {
  if (status === "sending") return { text: "Sending your Answer…", locked: false };
  if (status === "locked") return { text: "Answer locked", locked: true };
  return { text: (result && REFUSALS[result]) ?? "Your Answer was not accepted.", locked: false };
}

/** The Participant's Score on the leaderboard; final once the Session ended (or its final leaderboard came). */
function scoreOf(leaderboard: SessionLeaderboard | null, participantId: number | null, sessionOver: boolean): Score | null {
  const me = leaderboard?.entries.find((entry) => entry.participantId === participantId);
  if (!leaderboard || !me) return null;
  return {
    points: me.points,
    questionPoints: me.questionPoints,
    rank: me.rank,
    of: leaderboard.entries.length,
    final: sessionOver || leaderboard.ended,
  };
}
