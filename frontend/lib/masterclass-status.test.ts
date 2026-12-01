import { describe, expect, it } from "vitest";
import { masterclassStatusLabel, statusTone } from "./masterclass-status";

describe("how a Masterclass's status reads", () => {
  it("gives Draft, Open and Closed a pill tone each, so they never look alike", () => {
    expect(statusTone("Draft")).toBe("neutral");
    expect(statusTone("Open")).toBe("success");
    expect(statusTone("Closed")).toBe("muted");
  });

  it("names the status with its full term for screen readers", () => {
    expect(masterclassStatusLabel("Draft")).toBe("Masterclass Draft");
    expect(masterclassStatusLabel("Closed")).toBe("Masterclass Closed");
  });
});
