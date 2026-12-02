import { describe, expect, it } from "vitest";
import type { WorkshopOverview } from "./courses";
import type { MasterclassStatus } from "./domain";
import {
  masterclassActions,
  masterclassHref,
  masterclassTabs,
  overviewSteps,
  sessionCount,
  startSessionHref,
  type MasterclassProgress,
} from "./masterclass-page";

const tabsOf = (status: MasterclassStatus) =>
  masterclassTabs({ id: 7, status }, "overview").map(({ label, disabled, live }) => ({ label, disabled: disabled !== undefined, live: live ?? false }));

describe("which tabs a Masterclass page has", () => {
  it("lets an Open Masterclass use every tab, with Live marked live", () => {
    expect(tabsOf("Open")).toEqual([
      { label: "Overview", disabled: false, live: false },
      { label: "Live", disabled: false, live: true },
      { label: "Results", disabled: false, live: false },
    ]);
  });

  it("keeps Live and Results on a Draft, disabled", () => {
    expect(tabsOf("Draft")).toEqual([
      { label: "Overview", disabled: false, live: false },
      { label: "Live", disabled: true, live: false },
      { label: "Results", disabled: true, live: false },
    ]);
  });

  it("keeps Live on a Closed Masterclass, disabled, and its Results", () => {
    expect(tabsOf("Closed")).toEqual([
      { label: "Overview", disabled: false, live: false },
      { label: "Live", disabled: true, live: false },
      { label: "Results", disabled: false, live: false },
    ]);
  });

  it("says why a tab is disabled", () => {
    const [, live, results] = masterclassTabs({ id: 7, status: "Draft" }, "overview");

    expect(live?.disabled).toMatch(/Open/);
    expect(results?.disabled).toMatch(/Open/);
  });

  it("links each tab to its address and marks only the one shown as current", () => {
    expect(masterclassTabs({ id: 7, status: "Open" }, "results").map(({ href, current }) => [href, current ?? false])).toEqual([
      ["/host/masterclass/7", false],
      ["/host/masterclass/7/live", false],
      ["/host/masterclass/7/results", true],
    ]);
  });

  it("marks Live on a Closed Masterclass as current as well as disabled while its final view is shown", () => {
    const [, live] = masterclassTabs({ id: 7, status: "Closed" }, "live");

    expect(live).toMatchObject({ current: true, disabled: expect.any(String) });
  });
});

describe("Start Session on the Overview", () => {
  it("leads to Live with the Difficulty mix unfolded", () => {
    expect(startSessionHref(7)).toBe("/host/masterclass/7/live?start=1");
  });
});

describe("which page actions a Masterclass offers", () => {
  it("opens or deletes a Draft", () => {
    expect(masterclassActions("Draft")).toEqual(["open", "delete"]);
  });

  it("only closes an Open Masterclass", () => {
    expect(masterclassActions("Open")).toEqual(["close"]);
  });

  it("only deletes a Closed Masterclass", () => {
    expect(masterclassActions("Closed")).toEqual(["delete"]);
  });
});

const questions = { easy: 2, medium: 1, hard: 1 };
const unitTests: WorkshopOverview = { id: 11, slug: "unit-tests", title: "Unit tests", number: 1, questions };
const testDoubles: WorkshopOverview = { id: 12, slug: "test-doubles", title: "Test doubles", number: 2, questions };
const integration: WorkshopOverview = { id: 13, slug: "integration-tests", title: "Integration tests", number: 3, questions };
const course = [unitTests, testDoubles, integration];

const stepsOf = (masterclass: MasterclassProgress) => overviewSteps(course, masterclass).map(({ workshop, step }) => [workshop.title, step]);

describe("where each Workshop stands on the Overview", () => {
  it("shows ended, next and locked Workshops between Sessions", () => {
    expect(stepsOf({ status: "Open", nextWorkshopId: testDoubles.id, workshopIdsWithSession: [unitTests.id], runningWorkshopId: null })).toEqual([
      ["Unit tests", "done"],
      ["Test doubles", "next"],
      ["Integration tests", "locked"],
    ]);
  });

  it("shows the Workshop whose Session runs as running, and the one after it as next", () => {
    expect(
      stepsOf({ status: "Open", nextWorkshopId: testDoubles.id, workshopIdsWithSession: [unitTests.id], runningWorkshopId: unitTests.id }),
    ).toEqual([
      ["Unit tests", "running"],
      ["Test doubles", "next"],
      ["Integration tests", "locked"],
    ]);
  });

  it("shows the Workshops without a Session as missed once the Masterclass is Closed", () => {
    expect(stepsOf({ status: "Closed", nextWorkshopId: testDoubles.id, workshopIdsWithSession: [unitTests.id], runningWorkshopId: null })).toEqual([
      ["Unit tests", "done"],
      ["Test doubles", "missed"],
      ["Integration tests", "missed"],
    ]);
  });
});

describe("where a Masterclass opens from the list", () => {
  it("opens an Open Masterclass on Live", () => {
    expect(masterclassHref({ id: 7, status: "Open" })).toBe("/host/masterclass/7/live");
  });

  it.each(["Draft", "Closed"] as const)("opens a %s Masterclass on Overview", (status) => {
    expect(masterclassHref({ id: 7, status })).toBe("/host/masterclass/7");
  });
});

describe("the Sessions held of the Workshops of a Masterclass", () => {
  it("counts the Sessions held of the Workshops the backend counted", () => {
    expect(sessionCount({ workshopIdsWithSession: [unitTests.id], workshops: 3 })).toEqual({ held: 1, of: 3 });
  });

  it("is 0 / 0 for a Course without Workshops", () => {
    expect(sessionCount({ workshopIdsWithSession: [], workshops: 0 })).toEqual({ held: 0, of: 0 });
  });
});
