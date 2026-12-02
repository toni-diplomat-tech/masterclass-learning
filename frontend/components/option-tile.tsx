import type { ReactNode } from "react";
import { Meter } from "./meter";
import styles from "./option-tile.module.scss";

export type OptionTileState = "idle" | "selected" | "correct" | "wrong";

/** A, B, C… for option positions 1, 2, 3… */
export function optionLetter(position: number): string {
  return String.fromCharCode(64 + position);
}

/** The list of answer option tiles: one column, on the phone and on the projector surface alike. */
export function OptionTiles({ children }: { children: ReactNode }) {
  return <ol className={styles.tiles}>{children}</ol>;
}

/**
 * One answer option: its letter, its text and, once revealed, how many chose it (`count`). With
 * `onChoose` it is a button (the phone). `state` colours it: selected (red), correct (green) or wrong (muted).
 * `lockedIn` puts a lock in place of the letter: the phone's Answer on this option counts.
 * On the projector: `count` null keeps the count's room empty while the Question runs, so nothing moves at
 * its Question Reveal; `of` (how many answered) adds a thin bar of the option's share along the bottom edge.
 */
export function OptionTile({
  position,
  state = "idle",
  disabled = false,
  onChoose,
  count,
  of,
  testId,
  correct,
  lockedIn = false,
  children,
}: {
  position: number;
  state?: OptionTileState;
  disabled?: boolean;
  onChoose?: () => void;
  count?: number | null;
  of?: number;
  testId: string;
  correct?: boolean;
  lockedIn?: boolean;
  children: ReactNode;
}) {
  const className = `${styles.tile} ${styles[state]}`;
  const content = (
    <>
      <span className={styles.letter} aria-hidden="true">
        {lockedIn ? <LockIcon /> : state === "correct" ? "✓" : optionLetter(position)}
      </span>
      <span className={styles.text}>
        <span className={styles.srOnly}>{optionLetter(position)}. </span>
        {children}
        {state === "correct" && <span className={styles.srOnly}> (correct)</span>}
        {lockedIn && <span className={styles.srOnly}> (Answer locked)</span>}
      </span>
      {count === null && <span className={styles.count} aria-hidden="true" />}
      {count !== undefined && count !== null && (
        <span className={styles.count} data-testid="option-answers">
          {count}
        </span>
      )}
      {count !== undefined && count !== null && of !== undefined && (
        <Meter value={count} max={of} tone={state === "correct" ? "correct" : "neutral"} className={styles.share} />
      )}
    </>
  );

  return (
    <li data-testid={testId} data-correct={correct} className={styles.item}>
      {onChoose ? (
        <button type="button" className={className} disabled={disabled} aria-pressed={state === "selected"} onClick={onChoose}>
          {content}
        </button>
      ) : (
        <div className={className}>{content}</div>
      )}
    </li>
  );
}

function LockIcon() {
  return (
    <svg
      data-testid="answer-locked"
      width="1.1em"
      height="1.1em"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}
