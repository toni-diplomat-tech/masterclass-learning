import { describe, expect, it } from "vitest";
import { feedbackNotices, IDLE, type ActionState } from "./form-feedback";

type Imported = { courseTitle: string };

const describeImport = (outcome: Imported) => `Imported ${outcome.courseTitle}.`;

const lead = (count: number) => (count === 1 ? "1 problem in the file." : `${count} problems in the file.`);

describe("form feedback", () => {
  it("says nothing before the action has run", () => {
    expect(feedbackNotices(IDLE)).toEqual([]);
  });

  it("lists why the action was refused as an alert", () => {
    expect(feedbackNotices({ kind: "refused", problems: ["Name is required.", "Pick a Course."] })).toEqual([
      { kind: "refused", tone: "error", role: "alert", lead: undefined, problems: ["Name is required.", "Pick a Course."], numbered: false },
    ]);
  });

  it("puts the lead line above the problems", () => {
    const [notice] = feedbackNotices({ kind: "refused", problems: ["Workshop 02 has no Lessons."] }, { refusedLead: "Nothing was changed:" });

    expect(notice).toMatchObject({ kind: "refused", lead: "Nothing was changed:", problems: ["Workshop 02 has no Lessons."] });
  });

  it("carries the count in a lead line that is worked out from it", () => {
    expect(feedbackNotices({ kind: "refused", problems: ["Workshop 02 has no Lessons."] }, { refusedLead: lead })[0]).toMatchObject({
      lead: "1 problem in the file.",
    });
    expect(feedbackNotices({ kind: "refused", problems: ["One.", "Two.", "Three."] }, { refusedLead: lead })[0]).toMatchObject({
      lead: "3 problems in the file.",
    });
  });

  it("numbers many problems and offers to copy them all, one per line", () => {
    const [notice] = feedbackNotices({ kind: "refused", problems: ["Workshop 02 has no Lessons.", "Lesson 'fakes' has no URL."] }, { numbered: true });

    expect(notice).toMatchObject({
      numbered: true,
      copyAll: { label: "Copy all 2", text: "Workshop 02 has no Lessons.\nLesson 'fakes' has no URL." },
    });
  });

  it("neither numbers nor offers to copy a single problem", () => {
    const [notice] = feedbackNotices({ kind: "refused", problems: ["Workshop 02 has no Lessons."] }, { numbered: true });

    expect(notice).toMatchObject({ numbered: false });
    expect(notice).not.toHaveProperty("copyAll");
  });

  it("says nothing for a refusal without problems", () => {
    expect(feedbackNotices({ kind: "refused", problems: [] })).toEqual([]);
  });

  it("shows a failure as an alert", () => {
    expect(feedbackNotices({ kind: "failed", error: "The import failed. Try again." })).toEqual([
      { kind: "failed", tone: "error", role: "alert", text: "The import failed. Try again." },
    ]);
  });

  it("describes what came of a done action as a status", () => {
    const state: ActionState<Imported> = { kind: "done", outcome: { courseTitle: "Testing Fundamentals" } };

    expect(feedbackNotices(state, { describe: describeImport })).toEqual([
      { kind: "done", tone: "success", role: "status", text: "Imported Testing Fundamentals." },
    ]);
  });

  it("leaves a done action to the page when there is nothing to describe", () => {
    expect(feedbackNotices({ kind: "done" }, { describe: describeImport })).toEqual([]);
    expect(feedbackNotices({ kind: "done", outcome: { courseTitle: "Testing Fundamentals" } })).toEqual([]);
  });
});
