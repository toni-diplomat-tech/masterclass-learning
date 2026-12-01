import { describe, expect, it } from "vitest";
import type { QuestionRevealed, QuestionStarted } from "./live-masterclass";
import { emptyRecapNotice, lessonsIntro, recapFollowUp } from "./recap-view";
import type { RecapWorkshop } from "./recaps";

const stubsAndMocks = {
  number: 1,
  title: "Stubs and mocks",
  url: "https://example.com/testing-fundamentals/02-test-doubles/01-stubs-and-mocks",
  questions: [],
};

// The same Not attended entry whether the Participant joined after the Session or the Masterclass
// closed before it ran: the Recap doesn't say which.
const testDoubles: RecapWorkshop = {
  number: 2,
  slug: "test-doubles",
  title: "Test doubles",
  outcome: "NotAttended",
  lessons: [stubsAndMocks],
};

describe("what a Recap says", () => {
  it("lists the Lessons of a Not attended Workshop, also one that never ran before the Masterclass closed", () => {
    expect(lessonsIntro(testDoubles)).toBe("Not attended. These are the Workshop's Lessons to revisit:");
  });

  it("says when a Not attended Workshop has no Lessons left to revisit", () => {
    expect(lessonsIntro({ ...testDoubles, lessons: [] })).toBe(
      "Not attended. This Workshop has no Lessons to revisit.",
    );
  });

  it("introduces missed Lessons, and nothing for a Perfect score", () => {
    expect(lessonsIntro({ ...testDoubles, outcome: "MissedQuestions" })).toBe("Lessons to revisit:");
    expect(lessonsIntro({ ...testDoubles, outcome: "PerfectScore", lessons: [] })).toBeNull();
  });

  it("promises Workshops to come only while the Masterclass is Open", () => {
    expect(emptyRecapNotice("Open")).toBe("Nothing here yet. Each Workshop appears once its Session has ended.");
    expect(emptyRecapNotice("Closed")).toBe("This Masterclass is closed and has no Workshops to recap.");
  });
});

const firstTest: QuestionStarted = {
  masterclassId: 7,
  sessionId: 2,
  workshopTitle: "Test doubles",
  questionId: 201,
  number: 1,
  questionCount: 3,
  difficulty: "Easy",
  text: "What does a stub do?",
  options: [
    { position: 1, text: "Returns canned answers" },
    { position: 2, text: "Checks how it was called" },
  ],
  startedAt: "2026-01-15T10:00:00Z",
  deadline: "2026-01-15T10:00:20Z",
};

const firstTestRevealed: QuestionRevealed = {
  ...firstTest,
  correctOption: 1,
  options: firstTest.options.map((option) => ({ ...option, answers: 1 })),
  answered: 2,
  timedOut: 0,
  revealedAt: "2026-01-15T10:00:15Z",
  lastQuestion: false,
};

describe("a Participant's own Recap while the Masterclass is Open", () => {
  it("stays put between Sessions", () => {
    expect(recapFollowUp({ session: { step: "waiting" }, closed: false })).toBeNull();
    expect(
      recapFollowUp({
        session: { step: "ended", ended: { masterclassId: 7, sessionId: 1, endedAt: "2026-01-15T09:05:00Z" } },
        closed: false,
      }),
    ).toBeNull();
  });

  it("goes back to play once the next Session has a Question on", () => {
    expect(recapFollowUp({ session: { step: "question", question: firstTest, count: null }, closed: false })).toBe("play");
  });

  it("goes back to play when it connects during a Question Reveal", () => {
    expect(recapFollowUp({ session: { step: "revealed", revealed: firstTestRevealed }, closed: false })).toBe("play");
  });

  it("renders again once the Masterclass closes", () => {
    expect(recapFollowUp({ session: { step: "waiting" }, closed: true })).toBe("refresh");
  });
});
