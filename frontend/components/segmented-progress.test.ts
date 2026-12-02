import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SegmentedProgress } from "./segmented-progress";

const render = (value: number, max: number) =>
  renderToStaticMarkup(SegmentedProgress({ value, max, label: `Question ${value} of ${max}` }));

describe("SegmentedProgress", () => {
  it("is a labelled progressbar with one segment per step", () => {
    const html = render(3, 4);

    expect(html).toMatch(/role="progressbar"[^>]*aria-label="Question 3 of 4"/);
    expect(html).toContain('aria-valuenow="3"');
    expect(html).toContain('aria-valuemax="4"');
    expect(html.match(/<span/g)).toHaveLength(4);
  });

  it("marks the segments up to and including the current step as done", () => {
    expect(render(3, 4).match(/data-done="true"/g)).toHaveLength(3);
  });
});
