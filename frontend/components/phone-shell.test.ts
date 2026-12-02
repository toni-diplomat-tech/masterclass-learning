import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PhoneShell } from "./phone-shell";

const render = (props: Omit<Parameters<typeof PhoneShell>[0], "children">) =>
  renderToStaticMarkup(PhoneShell({ ...props, children: "content" }));

const headerOf = (html: string) => /<header[\s\S]*<\/header>/.exec(html)?.[0] ?? "";

describe("PhoneShell", () => {
  it("heads the screen with the logo mark as a home link, without the wordmark text", () => {
    const header = headerOf(render({}));

    expect(header).toMatch(/<a [^>]*href="\/"/);
    expect(header).not.toContain("masterclass");
  });

  it("shows the joined Participant's Nickname in the header", () => {
    const header = headerOf(render({ nickname: "Curious Otter" }));

    expect(header).toMatch(/data-testid="nickname"[^>]*>Curious Otter</);
  });

  it("has no Nickname before joining", () => {
    expect(render({})).not.toContain('data-testid="nickname"');
  });

  it("has no theme toggle", () => {
    expect(render({ nickname: "Curious Otter" })).not.toContain('data-testid="theme-toggle"');
  });

  it("is a phone surface", () => {
    expect(render({})).toMatch(/<main [^>]*data-surface="phone"/);
  });

  it("pins its pinned part above the content", () => {
    const html = renderToStaticMarkup(
      PhoneShell({ pinned: createElement("p", null, "the countdown"), children: createElement("p", null, "the options") }),
    );

    expect(html.indexOf("the countdown")).toBeGreaterThan(-1);
    expect(html.indexOf("the countdown")).toBeLessThan(html.indexOf("the options"));
  });
});
