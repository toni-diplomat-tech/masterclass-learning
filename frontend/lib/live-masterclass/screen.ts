import { workshopLabel } from "@/lib/format";
import { resultOf, type Answer } from "./merge";
import type {
  AnswerResult,
  LiveSession,
  MyResult,
  NextWorkshop,
  PhoneScreen,
  ProjectorScreen,
  ProjectorStage,
  RecapView,
  Score,
  SessionLeaderboard,
} from "./types";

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
        answerLocked: answer?.status === "locked",
        refusal: answer && refusalOf(answer),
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

/**
 * The Projector screen's stage: `loading` until the first connect has caught up, then where the Session
 * stands. Before any Session, `nextWorkshop` is the Workshop that comes first; after one, its SessionEnded says.
 */
export function projectorStage(
  { session, leaderboard }: Shown,
  caughtUp: boolean,
  participants: number,
  nextWorkshop: NextWorkshop | null,
): ProjectorStage {
  if (!caughtUp) return { kind: "loading" };
  switch (session.step) {
    case "waiting":
      return { kind: "beforeFirstSession", participants, nextWorkshop };
    case "ended":
      return { kind: "betweenSessions", leaderboard, nextWorkshop: session.ended.nextWorkshop, participants };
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

/**
 * What the Projector screen's one hidden polite status says: once per change of state, so never a count,
 * a Participant or the countdown.
 */
export function projectorAnnouncement(stage: ProjectorStage): string {
  switch (stage.kind) {
    case "loading":
      return "";
    case "beforeFirstSession":
      return stage.nextWorkshop ? `Join now. First up: ${label(stage.nextWorkshop)}` : "Join now.";
    case "question":
      return `Question ${stage.question.number} of ${stage.question.questionCount}`;
    case "revealed": {
      const { correctOption, options } = stage.revealed;
      const correct = options.find((option) => option.position === correctOption);
      return `Correct: ${String.fromCharCode(64 + correctOption)}${correct ? `, ${correct.text}` : ""}`;
    }
    case "betweenSessions":
      return stage.nextWorkshop ? `Session over. Next Workshop: ${label(stage.nextWorkshop)}` : "Session over.";
  }
}

const label = (workshop: NextWorkshop) => workshopLabel(workshop.number, workshop.title);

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

/** Why the server refused this Answer; null while it is sending or once it counts. */
function refusalOf({ status, result }: Answer): string | null {
  if (status !== "refused") return null;
  return (result && REFUSALS[result]) ?? "Your Answer was not accepted.";
}

/** The Participant's Score on the leaderboard; final once the Session ended (or its final leaderboard came). */
function scoreOf(leaderboard: SessionLeaderboard | null, participantId: number | null, sessionOver: boolean): Score | null {
  const me = leaderboard?.entries.find((entry) => entry.participantId === participantId);
  if (!leaderboard || !me) return null;
  return {
    points: me.points,
    rank: me.rank,
    of: leaderboard.entries.length,
    final: sessionOver || leaderboard.ended,
  };
}
