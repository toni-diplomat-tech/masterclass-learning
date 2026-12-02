import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Meter } from "./meter";

describe("Meter", () => {
  it("is a picture only, hidden from screen readers", () => {
    expect(renderToStaticMarkup(Meter({ value: 18, max: 26 }))).toMatch(/^<svg[^>]*aria-hidden="true"/);
  });

  it("draws the value as a share of the width, as an SVG attribute", () => {
    const html = renderToStaticMarkup(Meter({ value: 1, max: 4, tone: "correct" }));

    expect(html).toContain('<rect width="25" height="8"');
    expect(html).not.toContain("style=");
  });

  it("draws only the track when there is nothing to show", () => {
    for (const [value, max] of [
      [0, 10],
      [3, 0],
    ]) {
      expect(renderToStaticMarkup(Meter({ value, max })).match(/<rect/g)).toHaveLength(1);
    }
  });

  it("never draws past the track", () => {
    expect(renderToStaticMarkup(Meter({ value: 12, max: 10 }))).toContain('<rect width="100" height="8" class');
  });
});
