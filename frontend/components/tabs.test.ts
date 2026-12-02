import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Tabs, type TabItem } from "./tabs";

const render = (items: TabItem[]) => renderToStaticMarkup(createElement(Tabs, { label: "Masterclass", items }));

describe("Tabs", () => {
  it("is a named nav of links, the current one marked as the page", () => {
    const html = render([
      { href: "/host/masterclass/7", label: "Overview", current: true },
      { href: "/host/masterclass/7/results", label: "Results" },
    ]);

    expect(html).toMatch(/^<nav aria-label="Masterclass"/);
    expect(html).toMatch(/<a aria-current="page"[^>]*href="\/host\/masterclass\/7">Overview<\/a>/);
    expect(html).toMatch(/<a [^>]*href="\/host\/masterclass\/7\/results"[^>]*>Results<\/a>/);
    expect(html.match(/aria-current/g)).toHaveLength(1);
  });

  it("makes a disabled tab no link, and reads out its reason with it", () => {
    const html = render([{ href: "/host/masterclass/7/live", label: "Live", disabled: "Live opens once the Masterclass is Open." }]);

    expect(html).not.toContain("<a");
    expect(html).not.toContain("href=");
    const tab = html.match(/<span role="link" aria-disabled="true"[^>]*aria-describedby="([^"]+)"[^>]*>Live<\/span>/);
    expect(tab).not.toBeNull();
    expect(html).toMatch(new RegExp(`<span id="${tab?.[1]}"[^>]*>Live opens once the Masterclass is Open.</span>`));
  });

  it("can mark a disabled tab as the current page", () => {
    const html = render([{ href: "/host/masterclass/7/live", label: "Live", current: true, disabled: "The Masterclass is Closed." }]);

    expect(html).toMatch(/<span role="link" aria-disabled="true" aria-current="page"/);
  });

  it("names the live dot for screen readers", () => {
    expect(render([{ href: "/host/masterclass/7/live", label: "Live", live: true }])).toMatch(/Live<span[^>]*aria-hidden="true"[^>]*><\/span><span[^>]*> \(live\)<\/span>/);
  });
});
