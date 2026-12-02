import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Page, type PageWidth } from "./page";

const surfaceOf = (width: PageWidth) =>
  /data-surface="([^"]+)"/.exec(renderToStaticMarkup(Page({ width, children: "content" })))?.[1];

describe("Page", () => {
  it("marks the projector as the projector surface", () => {
    expect(surfaceOf("projector")).toBe("projector");
  });

  it("marks the phone and text widths as the phone surface", () => {
    expect(surfaceOf("phone")).toBe("phone");
    expect(surfaceOf("text")).toBe("phone");
  });
});
