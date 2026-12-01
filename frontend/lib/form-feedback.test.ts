import { describe, expect, it } from "vitest";
import { feedbackNotices, IDLE, type ActionState } from "./form-feedback";

type Imported = { courseTitle: string };

const describeImport = (outcome: Imported) => `Imported ${outcome.courseTitle}.`;

describe("form feedback", () => {
  it("says nothing before the action has run", () => {
    expect(feedbackNotices(IDLE)).toEqual([]);
  });

  it("lists why the action was refused as an alert", () => {
    expect(feedbackNotices({ kind: "refused", problems: ["Name is required.", "Pick a Course."] })).toEqual([
      { kind: "refused", tone: "error", role: "alert", lead: undefined, problems: ["Name is required.", "Pick a Course."] },
    ]);
  });

  it("puts the lead line above the problems", () => {
    const [notice] = feedbackNotices({ kind: "refused", problems: ["Workshop 02 has no Lessons."] }, { refusedLead: "Nothing was changed:" });

    expect(notice).toMatchObject({ kind: "refused", lead: "Nothing was changed:", problems: ["Workshop 02 has no Lessons."] });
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
