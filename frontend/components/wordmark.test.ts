import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Wordmark } from "./wordmark";

describe("Wordmark", () => {
  it("spells out masterclass.quiz by default", () => {
    expect(renderToStaticMarkup(Wordmark({}))).toContain("masterclass");
  });

  it("is plain text, not a link, when plain", () => {
    const html = renderToStaticMarkup(Wordmark({ plain: true }));
    expect(html).toMatch(/^<p[^>]*>/);
    expect(html).not.toContain("href");
  });

  it("is the logo mark alone as the mark variant", () => {
    expect(renderToStaticMarkup(Wordmark({ variant: "mark" }))).not.toContain("masterclass");
  });
});
