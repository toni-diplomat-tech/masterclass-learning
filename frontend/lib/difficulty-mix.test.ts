import { describe, expect, it } from "vitest";
import { mixProblem, startingMix, suggestedMix } from "./difficulty-mix";

describe("the suggested Difficulty mix", () => {
  it("asks 2 Easy, 2 Medium and 1 Hard Question when the Workshop has them", () => {
    expect(suggestedMix({ easy: 8, medium: 6, hard: 4 })).toEqual({ easy: 2, medium: 2, hard: 1 });
  });

  it("asks no more of a Difficulty than the Workshop has", () => {
    expect(suggestedMix({ easy: 1, medium: 0, hard: 3 })).toEqual({ easy: 1, medium: 0, hard: 1 });
  });
});

describe("the Difficulty mix check", () => {
  const available = { easy: 2, medium: 2, hard: 1 };

  it("lets a mix within the Workshop's Questions start", () => {
    expect(mixProblem({ easy: 2, medium: 2, hard: 1 }, available)).toBeNull();
  });

  it("lets a short Difficulty be filled from the others", () => {
    expect(mixProblem({ easy: 0, medium: 0, hard: 5 }, available)).toBeNull();
  });

  it("asks for at least one Question", () => {
    expect(mixProblem({ easy: 0, medium: 0, hard: 0 }, available)).toBe("Ask for at least one Question.");
  });

  it("refuses a mix larger than the Workshop", () => {
    expect(mixProblem({ easy: 3, medium: 2, hard: 1 }, available)).toBe("The mix asks for 6 Questions but the Workshop has only 5.");
  });
});

describe("the starting Difficulty mix", () => {
  const available = { easy: 4, medium: 1, hard: 1 };

  it("is the suggested mix before the first Session", () => {
    expect(startingMix(null, available)).toEqual({ easy: 2, medium: 1, hard: 1 });
  });

  it("is the last mix used when the Workshop has enough Questions in total, a short Difficulty being filled", () => {
    expect(startingMix({ easy: 1, medium: 3, hard: 2 }, available)).toEqual({ easy: 1, medium: 3, hard: 2 });
  });

  it("is the suggested mix when the Workshop has too few Questions for the last mix", () => {
    expect(startingMix({ easy: 3, medium: 3, hard: 1 }, available)).toEqual({ easy: 2, medium: 1, hard: 1 });
  });
});
