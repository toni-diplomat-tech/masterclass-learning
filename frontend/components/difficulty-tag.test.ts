import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DifficultyTag } from "./difficulty-tag";

describe("DifficultyTag", () => {
  it("names the Difficulty and marks it for its colour", () => {
    expect(renderToStaticMarkup(DifficultyTag({ difficulty: "Hard" }))).toMatch(/data-difficulty="Hard"[^>]*>Hard</);
  });
});
