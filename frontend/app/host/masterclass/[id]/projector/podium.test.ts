import { describe, expect, it } from "vitest";
import { podiumOf } from "./podium";

const row = (rank: number, participantId = rank) => ({ participantId, rank, nickname: `Participant ${participantId}`, points: 100 - rank });

describe("the Masterclass leaderboard's podium", () => {
  it("puts ranks 1 to 3 beside 4 to 10", () => {
    const rows = Array.from({ length: 12 }, (_, index) => row(index + 1));
    expect(podiumOf(rows)).toEqual({ top: rows.slice(0, 3), rest: rows.slice(3, 10) });
  });

  it("needs exactly three Participants in ranks 1 to 3", () => {
    expect(podiumOf([row(1), row(1, 2), row(3), row(3, 4), row(5)])).toBeNull();
    expect(podiumOf([row(1), row(2), row(2, 3), row(4)])).not.toBeNull();
  });

  it("needs at least four on the board", () => {
    expect(podiumOf([row(1), row(2), row(3)])).toBeNull();
  });
});
