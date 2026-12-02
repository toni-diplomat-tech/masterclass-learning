import { describe, expect, it } from "vitest";
import { loginAddress, loginNote, pageOf, returnPath } from "./host-login";

describe("the page a login goes on to (returnPath)", () => {
  it.each(["/host", "/host/courses", "/host/courses/3", "/host/masterclass/12/results?tab=heatmap", "/host/"])("goes on to %s", (next) => {
    expect(returnPath(next)).toBe(next);
  });

  it.each([
    ["another site", "https://evil.test/host"],
    ["a protocol-relative address", "//host"],
    ["a protocol-relative address to another site", "//evil.test/host"],
    ["a backslash", "/\\evil.test"],
    ["a backslash inside", "/host\\..\\play"],
    ["a dot-dot segment", "/host/../play"],
    ["an encoded dot-dot segment", "/host/%2e%2e/play"],
    ["a dot segment", "/host/./courses"],
    ["a path beside /host", "/hostile"],
    ["the login page", "/host/login"],
    ["the login page with a query", "/host/login?next=/host/courses"],
    ["a page under the login page", "/host/login/again"],
    ["a Participant page", "/play"],
    ["a relative path", "host/courses"],
    ["a scheme", "javascript:alert(1)"],
    ["whitespace", "/host/ courses"],
    ["a control character", "/host/\tcourses"],
    ["an empty string", ""],
  ])("refuses %s and goes to /host", (_case, next) => {
    expect(returnPath(next)).toBe("/host");
  });

  it.each([undefined, null, 42, ["/host/courses"]])("goes to /host without a string (%s)", (next) => {
    expect(returnPath(next)).toBe("/host");
  });
});

describe("the page a request shows (pageOf)", () => {
  it("keeps the path and query", () => {
    expect(pageOf(new URL("http://quiz.test/host/courses?sort=title"))).toBe("/host/courses?sort=title");
  });

  it("drops Next's internal _rsc parameter", () => {
    expect(pageOf(new URL("http://quiz.test/host/courses?_rsc=1x2y"))).toBe("/host/courses");
    expect(pageOf(new URL("http://quiz.test/host/courses?sort=title&_rsc=1x2y"))).toBe("/host/courses?sort=title");
  });
});

describe("the login page's address (loginAddress)", () => {
  it("carries the page to return to", () => {
    expect(loginAddress({ next: "/host/courses?sort=title" })).toBe("/host/login?next=%2Fhost%2Fcourses%3Fsort%3Dtitle");
  });

  it("is bare for /host or no page", () => {
    expect(loginAddress({ next: "/host" })).toBe("/host/login");
    expect(loginAddress({})).toBe("/host/login");
  });

  it("says when the login has ended", () => {
    expect(loginAddress({ next: "/host/courses", ended: true })).toBe("/host/login?next=%2Fhost%2Fcourses&ended=1");
    expect(loginAddress({ next: null, ended: true })).toBe("/host/login?ended=1");
  });

  it("leaves out a page that is not a Host page", () => {
    expect(loginAddress({ next: "//evil.test", ended: true })).toBe("/host/login?ended=1");
  });
});

describe("the note above the login form (loginNote)", () => {
  it("names the page to go on to", () => {
    expect(loginNote({ next: "/host/courses", ended: false })).toBe("Log in to go on to Courses.");
    expect(loginNote({ next: "/host/courses/3", ended: false })).toBe("Log in to go on to the Course.");
    expect(loginNote({ next: "/host/masterclass/12/live", ended: false })).toBe("Log in to go on to the Masterclass.");
    expect(loginNote({ next: "/host/masterclass/12/results/session/4", ended: false })).toBe("Log in to go on to the Results.");
    expect(loginNote({ next: "/host/masterclass/12/projector", ended: false })).toBe("Log in to go on to the Projector screen.");
  });

  it("says nothing for a bare /host", () => {
    expect(loginNote({ next: "/host", ended: false })).toBeNull();
  });

  it("says the login has ended and that anything sent was not saved", () => {
    expect(loginNote({ next: "/host/courses", ended: true })).toBe(
      "Your login has ended. Log in again to go back to Courses. Anything you just sent was not saved.",
    );
    expect(loginNote({ next: "/host", ended: true })).toBe(
      "Your login has ended. Log in again to go back to Masterclasses. Anything you just sent was not saved.",
    );
  });
});
