import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Ring } from "./ring";

describe("Ring", () => {
  it("draws its share as the arc's length, out of 100", () => {
    expect(renderToStaticMarkup(Ring({ value: 5, max: 20, children: "5" }))).toContain('stroke-dasharray="25 100"');
  });

  it("draws no arc at 0 and no more than a full one", () => {
    expect(renderToStaticMarkup(Ring({ value: 0, max: 20, children: "0" }))).not.toContain("stroke-dasharray");
    expect(renderToStaticMarkup(Ring({ value: 30, max: 20, children: "30" }))).toContain('stroke-dasharray="100 100"');
  });
});
