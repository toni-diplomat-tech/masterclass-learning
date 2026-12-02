import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EmptyState } from "./text";

describe("EmptyState", () => {
  it("is muted text without a title", () => {
    expect(renderToStaticMarkup(createElement(EmptyState, null, "No Courses yet."))).toMatch(/^<p [^>]*>No Courses yet.<\/p>$/);
  });

  it("is an alert with its action in the error tone", () => {
    const html = renderToStaticMarkup(
      createElement(EmptyState, { title: "This Masterclass could not be loaded", tone: "error", action: createElement("button", null, "Try again") }),
    );

    expect(html).toMatch(/^<div role="alert"/);
    expect(html).toContain("This Masterclass could not be loaded");
    expect(html).toContain("<button>Try again</button>");
  });
});
