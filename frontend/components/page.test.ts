import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Page } from "./page";

const surfaceOf = (width: Parameters<typeof Page>[0]["width"]) =>
  /data-surface="([^"]+)"/.exec(renderToStaticMarkup(Page({ width, children: "content" })))?.[1];

describe("Page", () => {
  it("marks the projector as the projector surface", () => {
    expect(surfaceOf("projector")).toBe("projector");
  });

  it("marks every other width as the phone surface", () => {
    expect(surfaceOf("phone")).toBe("phone");
    expect(surfaceOf("text")).toBe("phone");
    expect(surfaceOf("wide")).toBe("phone");
  });
});
