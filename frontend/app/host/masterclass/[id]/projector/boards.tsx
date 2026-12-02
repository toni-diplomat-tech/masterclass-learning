import { Leaderboard, type LeaderboardRow } from "@/components/leaderboard";
import { EmptyState } from "@/components/text";
import { podiumOf } from "./podium";
import styles from "./projector-screen.module.scss";

// The leaderboards on the Projector screen: never all of them, no pages and no scrolling. Each phone shows
// its own place, which is what "your place is on your phone" points to.

/** The side column's Session leaderboard: the top 5, or "Nobody scored" in its place. */
export function SideBoard({ rows }: { rows: LeaderboardRow[] }) {
  if (rows.length === 0) return <EmptyState>Nobody scored in this Session.</EmptyState>;
  return <Leaderboard rows={rows.slice(0, 5)} rowTestId="leaderboard-entry" size="sm" />;
}

/**
 * The Masterclass leaderboard, full width, once Closed: ranks 1 to 3 as big rows beside 4 to 10 when exactly
 * three Participants hold them and more follow; otherwise two columns of five. Then how many more there are.
 */
export function MasterclassBoard({ rows }: { rows: LeaderboardRow[] }) {
  const podium = podiumOf(rows);
  const more = rows.length - 10;
  return (
    <section data-testid="masterclass-leaderboard" className={styles.board}>
      <h1>Masterclass leaderboard</h1>
      {rows.length === 0 ? (
        <EmptyState>Nobody scored in this Masterclass.</EmptyState>
      ) : podium ? (
        <div className={styles.podium}>
          <Leaderboard rows={podium.top} rowTestId="masterclass-leaderboard-entry" size="lg" />
          <Leaderboard rows={podium.rest} rowTestId="masterclass-leaderboard-entry" />
        </div>
      ) : (
        <Leaderboard rows={rows.slice(0, 10)} rowTestId="masterclass-leaderboard-entry" columns={2} />
      )}
      {rows.length > 0 && (
        <p className={styles.more}>
          {more > 0 ? `and ${more} more · your` : "Your"} place and your Recap are on your phone
        </p>
      )}
    </section>
  );
}
