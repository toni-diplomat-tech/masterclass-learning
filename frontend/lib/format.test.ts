import { describe, expect, it } from "vitest";
import { formatPercent, MISSING, workshopLabel } from "./format";

describe("a percentage", () => {
  it("reads as a whole number with a percent sign", () => {
    expect(formatPercent(75)).toBe("75%");
    expect(formatPercent(0)).toBe("0%");
  });

  it("is a dash when there is nothing to count", () => {
    expect(formatPercent(null)).toBe("–");
    expect(MISSING).toBe("–");
  });
});

describe("a Workshop's label", () => {
  it("pads the number to two digits before the title", () => {
    expect(workshopLabel(1, "Unit tests")).toBe("01 Unit tests");
  });

  it("keeps a number past 9 as it is", () => {
    expect(workshopLabel(12, "Test doubles")).toBe("12 Test doubles");
  });
});
