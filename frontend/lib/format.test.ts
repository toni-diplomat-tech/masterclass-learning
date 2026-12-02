import { describe, expect, it } from "vitest";
import { formatDate, formatFileSize, formatPercent, formatTime, MISSING, workshopLabel } from "./format";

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

describe("a file's size", () => {
  it("is in whole KB below a megabyte, never 0", () => {
    expect(formatFileSize(184_000)).toBe("184 KB");
    expect(formatFileSize(12)).toBe("1 KB");
    expect(formatFileSize(999_499)).toBe("999 KB");
  });

  it("is in MB with one decimal from a megabyte, counted in decimal units", () => {
    expect(formatFileSize(999_500)).toBe("1.0 MB");
    expect(formatFileSize(4_950_000)).toBe("5.0 MB");
    expect(formatFileSize(5_000_000)).toBe("5.0 MB");
  });
});

describe("a date", () => {
  it("is the day in the given time zone, which in the browser is its own", () => {
    const lateInUtc = "2026-03-01T23:30:00Z";

    expect(formatDate(lateInUtc, { locale: "en-GB", timeZone: "UTC" })).toBe("1 Mar 2026");
    expect(formatDate(lateInUtc, { locale: "en-GB", timeZone: "Europe/Berlin" })).toBe("2 Mar 2026");
  });
});

describe("a time of day", () => {
  it("is the time in the given time zone, which in the browser is its own", () => {
    const asOf = "2026-03-02T13:32:00Z";

    expect(formatTime(asOf, { locale: "en-GB", timeZone: "UTC" })).toBe("13:32");
    expect(formatTime(asOf, { locale: "en-GB", timeZone: "Europe/Berlin" })).toBe("14:32");
  });
});
