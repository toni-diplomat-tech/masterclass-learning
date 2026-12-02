import { workshopLabel } from "@/lib/format";
import { resultOf, type Answer } from "./merge";
import type {
  AnswerResult,
  HostControlStage,
  Late,
  LiveSession,
  MyResult,
  NextWorkshop,
  PhoneScreen,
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

/** The Host control screen's stage: `loading` until the first connect has caught up, then where the Session stands. */
export function hostControlStage({ session }: Shown, caughtUp: boolean): HostControlStage {
  if (!caughtUp) return { kind: "loading" };
  switch (session.step) {
    case "waiting":
      return { kind: "betweenSessions", sessionOver: false };
    case "ended":
      return { kind: "betweenSessions", sessionOver: true };
    case "question":
      return { kind: "question", question: session.question, answered: session.count?.answered ?? 0, of: session.count?.participants ?? null };
    case "revealed":
      return { kind: "revealed", revealed: session.revealed };
  }
}

/** How long past its due time a Question Reveal, or the next Question or Session end, counts as late. */
export const LATE_AFTER_MS = 5000;

/**
 * What the shown Session waits for and when that is late on the server's clock (ms since the epoch): a
 * running Question's Question Reveal, 5 s after its deadline; a revealed Question's next Question or Session
 * end, 5 s after its reveal pause should have ended. `key` names the moment, so a new one starts afresh.
 * Null between Sessions: nothing is due.
 */
export function lateDue(session: LiveSession): { late: Late; key: string; at: number } | null {
  if (session.step === "question") {
    const { questionId, sessionId, deadline } = session.question;
    return { late: "reveal", key: `reveal ${sessionId} ${questionId}`, at: Date.parse(deadline) + LATE_AFTER_MS };
  }
  if (session.step === "revealed") {
    const { questionId, sessionId, pauseEndsAt } = session.revealed;
    return { late: "next", key: `next ${sessionId} ${questionId}`, at: Date.parse(pauseEndsAt) + LATE_AFTER_MS };
  }
  return null;
}

/**
 * The Host control screen's page renders again once closed, and each time a Session starts or ends (keyed by
 * the Session and whether it has ended), so the run sheet and the Next Workshop follow.
 */
export function hostControlRefresh(session: LiveSession, closed: boolean): string | null {
  if (closed) return "closed";
  if (session.step === "question") return `session ${session.question.sessionId}`;
  if (session.step === "revealed") return `session ${session.revealed.sessionId}`;
  if (session.step === "ended") return `ended ${session.ended.sessionId}`;
  return null;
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
