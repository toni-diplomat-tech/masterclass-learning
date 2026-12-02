import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SegmentedProgress } from "./segmented-progress";

const render = (value: number, max: number) =>
  renderToStaticMarkup(SegmentedProgress({ value, max, label: `Question ${value} of ${max}` }));

describe("SegmentedProgress", () => {
  it("is a labelled progressbar with one segment per step", () => {
    const html = render(3, 4);

    expect(html).toMatch(/role="progressbar"[^>]*aria-label="Question 3 of 4"/);
    expect(html).toContain('aria-valuemin="0"');
    expect(html).toContain('aria-valuenow="3"');
    expect(html).toContain('aria-valuemax="4"');
    expect(html.match(/<span/g)).toHaveLength(4);
  });

  it("marks the segments up to and including the current step as done", () => {
    expect(render(3, 4).match(/data-done="true"/g)).toHaveLength(3);
  });

  it("allows none done", () => {
    const html = render(0, 7);

    expect(html).toContain('aria-valuenow="0"');
    expect(html).not.toContain('data-done="true"');
  });

  it("shows the count beside the bar when asked, hidden from screen readers (the bar has the label)", () => {
    const html = renderToStaticMarkup(SegmentedProgress({ value: 5, max: 7, label: "5 of 7 Workshops", showCount: true }));

    expect(html).toMatch(/<span aria-hidden="true"[^>]*>5 \/ 7<\/span>/);
    expect(render(5, 7)).not.toContain("5 / 7");
  });
});
