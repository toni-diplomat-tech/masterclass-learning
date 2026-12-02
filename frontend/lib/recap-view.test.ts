import { describe, expect, it } from "vitest";
import { emptyRecapNotice, lessonsIntro } from "./recap-view";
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

  it("says a Participant who joined during the Session got every Question they answered Correct", () => {
    expect(lessonsIntro({ ...testDoubles, outcome: "JoinedLate", lessons: [] })).toBe(
      "You joined during this Session, and every Question you answered was Correct.",
    );
  });

  it("promises Workshops to come only while the Masterclass is Open", () => {
    expect(emptyRecapNotice("Open")).toBe("Nothing here yet. Each Workshop appears once its Session has ended.");
    expect(emptyRecapNotice("Closed")).toBe("This Masterclass is closed and has no Workshops to recap.");
  });
});
