import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OutcomeBar } from "./outcome-bar";

const markup = (correct: number, incorrect: number, timedOut: number) => renderToStaticMarkup(OutcomeBar({ correct, incorrect, timedOut }));
const text = (html: string) => html.replace(/<[^>]+>/g, "");
const segments = (html: string) => [...html.matchAll(/<svg x="([\d.]+)%" width="([\d.]+)%"/g)].map(([, x, width]) => [Number(x), Number(width)]);

describe("OutcomeBar", () => {
  it("stacks Correct, Incorrect and Timed out in that order, by share", () => {
    expect(segments(markup(18, 6, 2))).toEqual([
      [0, (100 * 18) / 26],
      [(100 * 18) / 26, (100 * 6) / 26],
      [(100 * 24) / 26, (100 * 2) / 26],
    ]);
  });

  it("says every count as text, zeros included, each with its outcome", () => {
    expect(text(markup(18, 0, 2))).toBe("18 Correct0 Incorrect2 Timed out");
  });

  it("draws no segment for a zero, and no gap before the first one drawn", () => {
    const html = markup(0, 3, 0);

    expect(segments(html)).toEqual([[0, 100]]);
    expect(html).not.toContain("<line");
  });

  it("draws only the empty track when there is no Answer", () => {
    const html = markup(0, 0, 0);

    expect(segments(html)).toEqual([]);
    expect(text(html)).toBe("0 Correct0 Incorrect0 Timed out");
  });

  it("is a picture for the eye only, without inline style", () => {
    const html = markup(1, 1, 1);

    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html).not.toContain("style=");
  });
});
