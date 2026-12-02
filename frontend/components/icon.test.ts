import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Icon } from "./icon";

describe("Icon", () => {
  it("is hidden from screen readers and drawn in the text colour", () => {
    const html = renderToStaticMarkup(Icon({ name: "trash" }));

    expect(html).toMatch(/^<svg[^>]*aria-hidden="true"/);
    expect(html).toContain('stroke="currentColor"');
    expect(html).toContain('width="16"');
  });

  it("comes in a 20px size", () => {
    expect(renderToStaticMarkup(Icon({ name: "power", size: 20 }))).toContain('width="20"');
  });
});
