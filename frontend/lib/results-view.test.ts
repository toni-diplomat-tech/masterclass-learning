import { describe, expect, it } from "vitest";
import {
  hardestWorkshop,
  heatmapCell,
  parseResultsSort,
  resultsPage,
  sortParticipants,
  type ResultsParticipant,
  type ResultsWorkshop,
  type SessionFigures,
} from "./results-view";

const participant = (nickname: string, rank: number | null, percent: number | null, id = nickname.length): ResultsParticipant => ({
  participantId: id,
  nickname,
  recapToken: `token-${nickname}`,
  points: 0,
  rank,
  accuracy: percent === null ? null : { correct: percent, total: 100, percent },
  sessions: [],
});

const figures = (percent: number | null): SessionFigures => ({
  sessionId: 1,
  questions: 10,
  attended: percent === null ? 0 : 10,
  perfectScores: 0,
  correct: percent ?? 0,
  incorrect: 0,
  timedOut: 0,
  accuracy: percent === null ? null : { correct: percent, total: 100, percent },
});

const workshop = (number: number, state: ResultsWorkshop["state"], percent: number | null = null): ResultsWorkshop => ({
  workshopId: 10 + number,
  number,
  title: `Workshop ${number}`,
  state,
  session: state === "Ended" ? figures(percent) : null,
});

const names = (sorted: ResultsParticipant[]) => sorted.map(({ nickname }) => nickname);

describe("sorting the heatmap", () => {
  const otter = participant("Quiet Otter", 2, 55, 1);
  const fox = participant("brave Fox", 1, 90, 2);
  const heron = participant("Calm Heron", 2, 55, 3);
  const owl = participant("Witty Owl", null, null, 4); // No Answer in an ended Session yet.
  const lynx = participant("Zesty Lynx", 4, 20, 5);
  const everyone = [otter, owl, fox, lynx, heron];

  it("follows the leaderboard by default, equal ranks by Nickname and no rank last", () => {
    expect(names(sortParticipants(everyone, "leaderboard"))).toEqual(["brave Fox", "Calm Heron", "Quiet Otter", "Zesty Lynx", "Witty Owl"]);
  });

  it("sorts by Nickname from A to Z, whatever the case", () => {
    expect(names(sortParticipants(everyone, "nickname"))).toEqual(["brave Fox", "Calm Heron", "Quiet Otter", "Witty Owl", "Zesty Lynx"]);
  });

  it("puts the lowest Accuracy first and no Accuracy last", () => {
    expect(names(sortParticipants(everyone, "accuracy"))).toEqual(["Zesty Lynx", "Calm Heron", "Quiet Otter", "brave Fox", "Witty Owl"]);
  });

  it("leaves the list it was given alone", () => {
    sortParticipants(everyone, "nickname");
    expect(everyone[0]).toBe(otter);
  });

  it("reads the sort from the address, the leaderboard for anything else", () => {
    expect([parseResultsSort("nickname"), parseResultsSort("accuracy"), parseResultsSort("points"), parseResultsSort(null)]).toEqual([
      "nickname",
      "accuracy",
      "leaderboard",
      "leaderboard",
    ]);
  });
});

describe("the Hardest Workshop", () => {
  it("is the ended Session with the lowest group Accuracy", () => {
    const hardest = hardestWorkshop([workshop(1, "Ended", 80), workshop(2, "Ended", 48), workshop(3, "Ended", 67)]);

    expect([hardest?.workshop.number, hardest?.accuracy.percent]).toEqual([2, 48]);
  });

  it("needs two ended Sessions with an Accuracy to compare", () => {
    expect(hardestWorkshop([workshop(1, "Ended", 40), workshop(2, "Running"), workshop(3, "NotRun")])).toBeNull();
    expect(hardestWorkshop([workshop(1, "Ended", 40), workshop(2, "Ended", null)])).toBeNull();
    expect(hardestWorkshop([])).toBeNull();
  });

  it("goes to the earlier Workshop on a tie", () => {
    expect(hardestWorkshop([workshop(1, "Ended", 90), workshop(2, "Ended", 55), workshop(3, "Ended", 55)])?.workshop.number).toBe(2);
  });

  it("leaves out a Session nobody attended", () => {
    expect(hardestWorkshop([workshop(1, "Ended", null), workshop(2, "Ended", 70), workshop(3, "Ended", 75)])?.workshop.number).toBe(2);
  });
});

describe("a heatmap cell", () => {
  const ended = workshop(1, "Ended", 50);
  const taken = (correct: number, total: number, { questions = total, perfect = false } = {}): ResultsParticipant => ({
    ...participant("Quiet Otter", 1, 50),
    sessions: [{ workshopId: ended.workshopId, correct, total, questions, points: 0, perfect }],
  });

  it("is the Accuracy of an ended Session, rounded as it is shown", () => {
    expect(heatmapCell(taken(2, 3), ended, "Open")).toEqual({ kind: "accuracy", percent: 67, perfect: false, partOf: null });
  });

  it("marks a Perfect score", () => {
    expect(heatmapCell(taken(10, 10, { perfect: true }), ended, "Closed")).toMatchObject({ percent: 100, perfect: true });
  });

  it("says how many Questions a late joiner could answer, with no Perfect score", () => {
    expect(heatmapCell(taken(1, 1, { questions: 10 }), ended, "Open")).toEqual({
      kind: "accuracy",
      percent: 100,
      perfect: false,
      partOf: { answered: 1, total: 10 },
    });
  });

  it("is Not attended, never 0%, for a Session without an Answer", () => {
    expect(heatmapCell(participant("Calm Heron", null, null), ended, "Open")).toEqual({ kind: "notAttended" });
  });

  it("stays empty while the Masterclass is Open and the Session has not ended", () => {
    expect(heatmapCell(taken(1, 1), workshop(2, "Running"), "Open")).toEqual({ kind: "empty", state: "Running" });
    expect(heatmapCell(taken(1, 1), workshop(3, "NotRun"), "Open")).toEqual({ kind: "empty", state: "NotRun" });
  });

  it("is Not run once a Closed Masterclass never ran the Session", () => {
    expect(heatmapCell(taken(1, 1), workshop(3, "NotRun"), "Closed")).toEqual({ kind: "notRun" });
  });
});

describe("which page the Results tab shows", () => {
  it("shows the Results once a Session has ended", () => {
    expect(resultsPage({ masterclassStatus: "Open", workshops: [workshop(1, "Ended", 50), workshop(2, "Running")] })).toBe("results");
  });

  it("waits for the first Session to end on a Draft or an Open Masterclass", () => {
    expect(resultsPage({ masterclassStatus: "Draft", workshops: [workshop(1, "NotRun")] })).toBe("waiting");
    expect(resultsPage({ masterclassStatus: "Open", workshops: [workshop(1, "Running")] })).toBe("waiting");
  });

  it("says no Session ran in a Closed Masterclass without one", () => {
    expect(resultsPage({ masterclassStatus: "Closed", workshops: [workshop(1, "NotRun"), workshop(2, "NotRun")] })).toBe("none");
  });
});
