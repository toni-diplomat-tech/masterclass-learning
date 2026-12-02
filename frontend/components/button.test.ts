import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./button";

describe("Button with an icon", () => {
  it("keeps its name when it has only the icon", () => {
    const html = renderToStaticMarkup(Button({ icon: "trash", "aria-label": "Delete Spring cohort" }));

    expect(html).toMatch(/^<button[^>]*aria-label="Delete Spring cohort"/);
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
  });

  it("cannot be given only an icon without a name", () => {
    // @ts-expect-error: a button with only an icon needs an aria-label.
    expect(renderToStaticMarkup(Button({ icon: "trash" }))).not.toContain("aria-label");
  });

  it("puts the icon before its label, hidden from screen readers", () => {
    const html = renderToStaticMarkup(Button({ icon: "power", children: "Close Masterclass" }));

    expect(html).toMatch(/<svg[^>]*aria-hidden="true"[^>]*>.*<\/svg>Close Masterclass<\/button>$/);
  });

  it("shows the spinner instead of the icon while loading", () => {
    const html = renderToStaticMarkup(Button({ icon: "trash", loading: true, children: "Deleting…" }));

    expect(html).not.toContain("<svg");
    expect(html).toContain('aria-busy="true"');
  });
});
