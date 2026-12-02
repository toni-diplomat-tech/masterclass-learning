import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Difficulty } from "@/lib/domain";
import { QuestionMeta } from "./question-meta";

const QUESTION = { workshopTitle: "Unit tests", number: 2, questionCount: 5, difficulty: "Medium" as Difficulty };

const render = (question = QUESTION) =>
  renderToStaticMarkup(createElement(QuestionMeta, { question, countdown: { phase: "running", seconds: 12 } }));

const renderRevealed = (points: number | null) => renderToStaticMarkup(createElement(QuestionMeta, { question: QUESTION, points }));

const progressOf = (html: string) => /<div [^>]*role="progressbar"[\s\S]*?<\/div>/.exec(html)?.[0] ?? "";

describe("QuestionMeta", () => {
  it("shows the progress as one segment per Question, labelled Question n of N", () => {
    const progress = progressOf(render());

    expect(progress).toContain('aria-label="Question 2 of 5"');
    expect(progress.match(/<span/g)).toHaveLength(5);
  });

  it("marks the segments up to and including the current Question as done", () => {
    const progress = progressOf(render({ ...QUESTION, number: 3, questionCount: 4 }));

    expect(progress.match(/data-done="true"/g)).toHaveLength(3);
  });

  it("names the Workshop, the step as n/N and the Difficulty", () => {
    const html = render();

    expect(html).toContain(">Unit tests<");
    expect(html).toContain(">2/5<");
    expect(html).toMatch(/data-difficulty="Medium"[^>]*>Medium</);
  });

  it("shows the countdown", () => {
    expect(render()).toMatch(/data-testid="countdown"[^>]*>[\s\S]*12/);
  });

  it("shows the Participant's Points in the Session in the countdown's place once revealed", () => {
    const html = renderRevealed(120);

    expect(html).toMatch(/data-testid="session-points"[^>]*>120 pts</);
    expect(html).not.toContain('data-testid="countdown"');
  });

  it("leaves the Points' place empty until the Participant's score is known", () => {
    expect(renderRevealed(null)).not.toContain('data-testid="session-points"');
  });
});
