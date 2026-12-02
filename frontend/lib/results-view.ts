import type { MasterclassStatus } from "./domain";
import type { Accuracy } from "./masterclasses";

// Runtime-neutral, so the browser and server share it: the Host's Results of a Masterclass and the rules for
// showing them (sorting the heatmap, the Hardest Workshop, a heatmap cell).

/** Whether a Workshop's Session has not run, is running, or has ended. */
export type SessionState = "NotRun" | "Running" | "Ended";

/**
 * An ended Session: its Questions, how many Participants attended (an Answer in it, Timed out included) and had a
 * Perfect score, its Answers by outcome, and its group Accuracy (null when nobody attended).
 */
export type SessionFigures = {
  sessionId: number;
  questions: number;
  attended: number;
  perfectScores: number;
  correct: number;
  incorrect: number;
  timedOut: number;
  accuracy: Accuracy | null;
};

/** A Workshop of the Masterclass, the state of its Session, and the Session's figures once it has ended. */
export type ResultsWorkshop = { workshopId: number; number: number; title: string; state: SessionState; session: SessionFigures | null };

/**
 * A Participant in an ended Session: Correct of total (the Questions they could answer, fewer than `questions` when
 * they joined during it), their Points, and whether every Question of the Session was Correct.
 */
export type ParticipantSession = { workshopId: number; correct: number; total: number; questions: number; points: number; perfect: boolean };

/**
 * A Participant's Results over the ended Sessions: Points, Accuracy (null with no Answer) and Masterclass leaderboard
 * rank (equal Points share a rank; null with no Answer), one entry per ended Session they attended, and the token
 * of their Recap link.
 */
export type ResultsParticipant = {
  participantId: number;
  nickname: string;
  recapToken: string;
  points: number;
  rank: number | null;
  accuracy: Accuracy | null;
  sessions: ParticipantSession[];
};

/**
 * The Results of a Masterclass: a snapshot of its ended Sessions as of `asOf` (UTC ISO). Workshops in Course order,
 * Participants by Nickname; `accuracy` is the group's over every ended Session.
 */
export type MasterclassResults = {
  masterclassId: number;
  masterclassName: string;
  masterclassStatus: MasterclassStatus;
  courseTitle: string;
  asOf: string;
  accuracy: Accuracy | null;
  workshops: ResultsWorkshop[];
  participants: ResultsParticipant[];
};

/** How the heatmap's rows are sorted: by the Masterclass leaderboard (the default), by Nickname, or lowest Accuracy first. */
export type ResultsSort = "leaderboard" | "nickname" | "accuracy";

export const RESULTS_SORTS: { value: ResultsSort; label: string }[] = [
  { value: "leaderboard", label: "Leaderboard" },
  { value: "nickname", label: "Nickname" },
  { value: "accuracy", label: "Lowest Accuracy" },
];

/** The sort an address asks for (`?sort=`); anything else is the leaderboard. */
export function parseResultsSort(value: string | null | undefined): ResultsSort {
  return RESULTS_SORTS.find((sort) => sort.value === value)?.value ?? "leaderboard";
}

// Nothing (no rank, no Accuracy) sorts after everything.
const last = (value: number | null | undefined) => value ?? Number.POSITIVE_INFINITY;

const byNickname = (a: ResultsParticipant, b: ResultsParticipant) =>
  a.nickname.localeCompare(b.nickname, undefined, { sensitivity: "base" }) || a.participantId - b.participantId;

/**
 * The heatmap's rows. Leaderboard: by rank, equal ranks by Nickname. Nickname: A to Z. Lowest Accuracy: lowest
 * first, since the leaderboard already shows the top; equal Accuracy by Nickname. Both put a Participant without a
 * rank or an Accuracy (no Answer in an ended Session) last.
 */
export function sortParticipants(participants: readonly ResultsParticipant[], sort: ResultsSort): ResultsParticipant[] {
  switch (sort) {
    case "nickname":
      return participants.toSorted(byNickname);
    case "accuracy":
      return participants.toSorted((a, b) => last(a.accuracy?.percent) - last(b.accuracy?.percent) || byNickname(a, b));
    case "leaderboard":
      return participants.toSorted((a, b) => last(a.rank) - last(b.rank) || byNickname(a, b));
  }
}

/**
 * The Workshop whose ended Session had the lowest group Accuracy, with that Accuracy. There is nothing to compare
 * (null) until two ended Sessions have an Accuracy; a tie goes to the earlier Workshop in Course order.
 */
export function hardestWorkshop(workshops: readonly ResultsWorkshop[]): { workshop: ResultsWorkshop; accuracy: Accuracy } | null {
  const counted = workshops.flatMap((workshop) =>
    workshop.state === "Ended" && workshop.session?.accuracy ? [{ workshop, accuracy: workshop.session.accuracy }] : [],
  );
  if (counted.length < 2) return null;
  return counted.reduce((hardest, next) => (next.accuracy.percent < hardest.accuracy.percent ? next : hardest));
}

/** The ended Sessions, in Course order. */
export function endedWorkshops(workshops: readonly ResultsWorkshop[]): (ResultsWorkshop & { session: SessionFigures })[] {
  return workshops.flatMap((workshop) => (workshop.state === "Ended" && workshop.session ? [{ ...workshop, session: workshop.session }] : []));
}

/**
 * What a Participant's heatmap cell for a Workshop shows: `empty` while its Session has not ended in an Open
 * Masterclass (the header says why), `notRun` ("–") for a Workshop a Closed Masterclass never ran, `notAttended`
 * ("–", no shade) for an ended Session they had no Answer in, or their Accuracy there: `partOf` ("2 of 10") when
 * they could answer fewer Questions than the Session had, and `perfect` only for every Question Correct.
 */
export type HeatmapCell =
  | { kind: "empty"; state: "NotRun" | "Running" }
  | { kind: "notRun" }
  | { kind: "notAttended" }
  | { kind: "accuracy"; percent: number; perfect: boolean; partOf: { answered: number; total: number } | null };

export function heatmapCell(participant: ResultsParticipant, workshop: ResultsWorkshop, status: MasterclassStatus): HeatmapCell {
  if (workshop.state !== "Ended") {
    return status === "Closed" && workshop.state === "NotRun" ? { kind: "notRun" } : { kind: "empty", state: workshop.state };
  }
  const mine = participant.sessions.find((session) => session.workshopId === workshop.workshopId);
  if (!mine || mine.total === 0) return { kind: "notAttended" };
  return {
    kind: "accuracy",
    percent: Math.round((100 * mine.correct) / mine.total),
    perfect: mine.perfect,
    partOf: mine.total < mine.questions ? { answered: mine.total, total: mine.questions } : null,
  };
}

/**
 * Which page the Results tab shows: `results` once a Session has ended; else `waiting` ("Results appear after the
 * first Session ends", on a Draft or an Open Masterclass) or, for a Closed Masterclass that never ran one, `none`.
 */
export function resultsPage(results: Pick<MasterclassResults, "masterclassStatus" | "workshops">): "results" | "waiting" | "none" {
  if (results.workshops.some((workshop) => workshop.state === "Ended")) return "results";
  return results.masterclassStatus === "Closed" ? "none" : "waiting";
}
