import type { LeaderboardRow } from "@/components/leaderboard";

/**
 * The Masterclass leaderboard's podium: ranks 1 to 3 as big rows (`top`) and ranks 4 to 10 beside them
 * (`rest`), only when exactly three Participants hold ranks 1 to 3 and at least four are on the board.
 * Otherwise null: a tie that spills over, or too few, gets the plain two-column top 10.
 */
export function podiumOf(rows: LeaderboardRow[]): { top: LeaderboardRow[]; rest: LeaderboardRow[] } | null {
  const top = rows.filter((row) => row.rank <= 3);
  if (top.length !== 3 || rows.length < 4) return null;
  return { top, rest: rows.slice(3, 10) };
}
