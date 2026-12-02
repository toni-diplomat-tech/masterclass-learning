import { describe, expect, it } from "vitest";
import { consoleSection } from "./console-section";

describe("consoleSection", () => {
  it("marks Masterclasses on the list and on every page of a Masterclass", () => {
    expect(consoleSection("/host")).toBe("masterclasses");
    expect(consoleSection("/host/")).toBe("masterclasses");
    expect(consoleSection("/host/masterclass/7")).toBe("masterclasses");
    expect(consoleSection("/host/masterclass/7/live")).toBe("masterclasses");
    expect(consoleSection("/host/masterclass/7/results/session/3/question/2")).toBe("masterclasses");
  });

  it("marks Courses on the list and on a Course's page", () => {
    expect(consoleSection("/host/courses")).toBe("courses");
    expect(consoleSection("/host/courses/")).toBe("courses");
    expect(consoleSection("/host/courses/12")).toBe("courses");
  });

  it("marks nothing outside the sections, or before the path is known", () => {
    expect(consoleSection(null)).toBeNull();
    expect(consoleSection("/host/login")).toBeNull();
    expect(consoleSection("/host/masterclass")).toBeNull();
    expect(consoleSection("/host/coursesx")).toBeNull();
    expect(consoleSection("/host/masterclassy/1")).toBeNull();
    expect(consoleSection("/")).toBeNull();
  });
});
