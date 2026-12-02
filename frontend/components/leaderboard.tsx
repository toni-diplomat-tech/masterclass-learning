import styles from "./leaderboard.module.scss";

export type LeaderboardRow = { participantId: number; rank: number; nickname: string; points: number };

/**
 * Leaderboard rows: rank, Nickname and points, the podium (ranks 1–3) highlighted, larger on the
 * projector surface; `highlight` marks one Participant's own row. Each row carries `rowTestId`.
 * On the projector only: `columns` 2 sets the rows in two columns of five (top 10, read down then across),
 * and `size` picks the row size in units: `sm` (a side column), `md` (the default) or `lg` (big rows).
 */
export function Leaderboard({
  rows,
  rowTestId,
  highlight,
  columns = 1,
  size = "md",
}: {
  rows: LeaderboardRow[];
  rowTestId: string;
  highlight?: number | null;
  columns?: 1 | 2;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <ol className={[styles.board, styles[size], columns === 2 && styles.twoColumns].filter(Boolean).join(" ")}>
      {rows.map((row) => (
        <li
          key={row.participantId}
          data-testid={rowTestId}
          className={[styles.row, row.rank <= 3 && styles[`rank${row.rank}`], row.participantId === highlight && styles.me]
            .filter(Boolean)
            .join(" ")}
        >
          <span className={styles.rank}>{row.rank}.</span>
          <span className={styles.nickname}>{row.nickname}</span>
          <span className={styles.points}>{row.points}</span>
        </li>
      ))}
    </ol>
  );
}
