import type { Difficulty, DifficultyCounts } from "@/lib/domain";

// What the live screens render: a Masterclass's Session as the server last said, plus each role's view
// and commands. Times are UTC ISO strings.

/** A Question as it starts. Never says which option is correct. */
export type QuestionStarted = {
  masterclassId: number;
  sessionId: number;
  workshopTitle: string;
  questionId: number;
  number: number;
  questionCount: number;
  difficulty: Difficulty;
  text: string;
  options: { position: number; text: string }[];
  startedAt: string;
  deadline: string;
};

/** How many of those who can answer the running Question have. */
export type AnswerCount = {
  masterclassId: number;
  sessionId: number;
  questionId: number;
  answered: number;
  participants: number;
};

/** The running Question, revealed: the correct option and the counts. */
export type QuestionRevealed = {
  masterclassId: number;
  sessionId: number;
  workshopTitle: string;
  questionId: number;
  number: number;
  questionCount: number;
  difficulty: Difficulty;
  text: string;
  correctOption: number;
  options: { position: number; text: string; answers: number }[];
  answered: number;
  timedOut: number;
  revealedAt: string;
  /** No Question follows: the Session ends after the reveal pause. */
  lastQuestion: boolean;
};

/** Where a running or revealed Question sits, for its meta chips or meta row: Workshop, n of N, Difficulty. */
export type QuestionPlace = Pick<QuestionStarted, "workshopTitle" | "number" | "questionCount" | "difficulty">;

/** The Session is over (after the pause following its last reveal). */
export type SessionEnded = { masterclassId: number; sessionId: number; endedAt: string };

/** One Participant on a leaderboard. Equal points share a rank (1, 1, 3). */
export type LeaderboardEntry = {
  rank: number;
  participantId: number;
  nickname: string;
  /** The Session's points so far (revealed Questions only). */
  points: number;
  /** Points scored on the latest revealed Question. */
  questionPoints: number;
};

/** A Session's leaderboard after each reveal, and final (`ended`) once the Session ends. Highest points first. */
export type SessionLeaderboard = {
  masterclassId: number;
  sessionId: number;
  workshopTitle: string;
  ended: boolean;
  entries: LeaderboardEntry[];
};

/** Where the live Session stands, as the server last said. */
export type LiveSession =
  | { step: "waiting" }
  | { step: "question"; question: QuestionStarted; count: AnswerCount | null }
  | { step: "revealed"; revealed: QuestionRevealed }
  | { step: "ended"; ended: SessionEnded };

/** What the server made of an Answer; only "Accepted" records it. */
export type AnswerResult =
  | "Accepted"
  | "TooLate"
  | "AlreadyAnswered"
  | "JoinedAfterStart"
  | "UnknownOption"
  | "NoSuchQuestion"
  | "UnknownParticipant";

/** An Answer's outcome once its Question is revealed. */
export type AnswerOutcome = "Correct" | "Incorrect" | "TimedOut";

/**
 * This phone's result on the revealed Question: its Answer's outcome, or why it has none of its own
 * (joined during the Question; or the tap was refused because an earlier Answer counts).
 */
export type MyResult = AnswerOutcome | "JoinedAfterStart" | "AlreadyAnswered";

/**
 * The screen's link to live updates: connecting until the first connect has caught up (also while it is
 * retried), live once caught up, reconnecting from a drop until caught up again, lost once the connection
 * closed for good (the server closed it, or reconnecting gave up).
 */
export type Connection = "connecting" | "live" | "reconnecting" | "lost";

/**
 * A Participant's place on the shown Session leaderboard: the Session's points so far, those the latest
 * revealed Question earned, and their rank of everyone on it. `final` once the Session has ended.
 */
export type Score = { points: number; rank: number; of: number; final: boolean };

/** What a phone shows. Copy is ready to render. */
export type PhoneScreen =
  /** Between Sessions; after one (`sessionOver`) with the final `score` and, if `recapLink`, the Recap link. */
  | { kind: "waiting"; sessionOver: boolean; score: Score | null; recapLink: boolean }
  /**
   * A running Question: the option `chosen` (null: none), whether a tile can still be tapped, whether the
   * Answer is locked (the server has one that counts) and, if the server refused it, why (`refusal`).
   */
  | { kind: "question"; question: QuestionStarted; chosen: number | null; canAnswer: boolean; answerLocked: boolean; refusal: string | null }
  /**
   * A Question Reveal with the option this phone `chosen` (null: no Answer with an outcome), its result
   * (`note`: no outcome of its own) and score.
   */
  | {
      kind: "revealed";
      revealed: QuestionRevealed;
      chosen: number | null;
      result: { text: string; tone: "correct" | "wrong" | "note" };
      score: Score | null;
    };

/** What the projector shows, each with the number of Participants who joined. */
export type ProjectorScreen =
  /** Between Sessions; after one (`sessionOver`) with its final leaderboard. */
  | { kind: "betweenSessions"; participants: number; sessionOver: boolean; leaderboard: SessionLeaderboard | null }
  /** A running Question: how many `answered` of the `of` who can (null: not known yet). */
  | { kind: "question"; question: QuestionStarted; answered: number; of: number | null; participants: number }
  /** A Question Reveal and the Session leaderboard after it. */
  | { kind: "revealed"; revealed: QuestionRevealed; leaderboard: SessionLeaderboard | null; participants: number };

/**
 * What a live screen shows: the role's screen, its link to live updates, when to render the page again
 * and the server's clock to count its Questions down on.
 */
export type LiveView<Screen> = {
  screen: Screen;
  connection: Connection;
  /**
   * Render the page again (router.refresh()) each time this turns to a new value other than null: once the
   * Masterclass is closed, and on the projector also once per Session started (the Next Workshop moves on).
   */
  refresh: string | null;
  /**
   * The server's time now (ms since the epoch): this device's clock corrected by its offset from the
   * server's, as last measured from a message carrying the server's time. The server is the time authority
   * and deadlines are on its clock: count down to them with it. The same function in every snapshot.
   */
  serverNow: () => number;
};

export type ProjectorView = LiveView<ProjectorScreen>;
export type PhoneView = LiveView<PhoneScreen>;

/**
 * A Participant's own Recap while the Masterclass is Open: go back to play once a Question is on (running
 * or revealed), render again once the Masterclass is closed (the Recap is final), or stay (null). It counts
 * nothing down, so it has no clock.
 */
export type RecapView = { followUp: "play" | "refresh" | null };

export type ProjectorCommands = {
  /** Starts a Workshop's Session. Resolves to every reason it was refused (empty: it started). */
  startSession: (workshopId: number, mix: DifficultyCounts) => Promise<string[]>;
  /** The backend timer follows the running Session again (restart recovery). Rejects if it failed. */
  resume: () => Promise<void>;
};

export type PhoneCommands = {
  /** Answers a running Question with the option at `option` (only while live); the screen follows its progress. */
  answer: (questionId: number, option: number) => Promise<void>;
};
