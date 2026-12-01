import { Leaderboard } from "@/components/leaderboard";
import { EmptyState } from "@/components/text";
import type { SessionLeaderboard } from "@/lib/live-masterclass";
import styles from "./projector.module.scss";

/**
 * The Session leaderboard on the projector: rank, Nickname and points, highest first, the top `limit`
 * Participants (equal points share a rank). Final once the Session has ended. Nothing while there is none.
 */
export function SessionLeaderboardTable({ leaderboard, limit = 10 }: { leaderboard: SessionLeaderboard | null; limit?: number }) {
  if (!leaderboard) return null;
  const shown = leaderboard.entries.slice(0, limit);
  return (
    <section data-testid="session-leaderboard" className={styles.leaderboard}>
      <h2 className={styles.leaderboardTitle}>{leaderboard.ended ? "Final leaderboard" : "Leaderboard"}</h2>
      {shown.length === 0 ? <EmptyState>No points yet.</EmptyState> : <Leaderboard rows={shown} rowTestId="leaderboard-entry" />}
      {leaderboard.entries.length > shown.length && <EmptyState>…and {leaderboard.entries.length - shown.length} more</EmptyState>}
    </section>
  );
}
