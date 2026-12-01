import { Leaderboard } from "@/components/leaderboard";
import { EmptyState } from "@/components/text";
import type { MasterclassLeaderboard } from "@/lib/masterclasses";
import styles from "./projector.module.scss";

/**
 * The Masterclass leaderboard on the projector at the end of the meeting: rank, Nickname and points summed
 * over all Sessions, highest first (equal points share a rank).
 */
export function MasterclassLeaderboardTable({ leaderboard }: { leaderboard: MasterclassLeaderboard }) {
  return (
    <section data-testid="masterclass-leaderboard" className={styles.leaderboard}>
      <h2 className={styles.leaderboardTitle}>Masterclass leaderboard</h2>
      {leaderboard.entries.length === 0 ? (
        <EmptyState>Nobody scored in this Masterclass.</EmptyState>
      ) : (
        <Leaderboard rows={leaderboard.entries} rowTestId="masterclass-leaderboard-entry" />
      )}
    </section>
  );
}
