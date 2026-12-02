import { Icon, type IconName } from "./icon";
import styles from "./outcome-bar.module.scss";

const OUTCOMES: { key: "correct" | "incorrect" | "timedOut"; word: string; icon: IconName }[] = [
  { key: "correct", word: "Correct", icon: "check" },
  { key: "incorrect", word: "Incorrect", icon: "close" },
  { key: "timedOut", word: "Timed out", icon: "minus" },
];

/**
 * Answers by outcome as one stacked bar, always Correct, Incorrect, Timed out: solid `correct`, solid `wrong` with a
 * `border-strong` outline, hollow with a dashed outline (as their cells; not hatched, which means Joined later).
 * A zero is not drawn; with no Answer at all only the empty track shows. The bar is an `aria-hidden` picture: the
 * counts beside it ("✓ 18 ✗ 6 – 2", zeros included) carry it, each with its outcome as hidden text. Shares are SVG
 * attributes, never inline style.
 */
export function OutcomeBar({ correct, incorrect, timedOut, className }: { correct: number; incorrect: number; timedOut: number; className?: string }) {
  const counts = { correct, incorrect, timedOut };
  const all = correct + incorrect + timedOut;
  const percentOf = (count: number) => (all > 0 ? (100 * count) / all : 0);
  const segments = [
    { key: "correct" as const, from: 0, share: percentOf(correct) },
    { key: "incorrect" as const, from: percentOf(correct), share: percentOf(incorrect) },
    { key: "timedOut" as const, from: percentOf(correct + incorrect), share: percentOf(timedOut) },
  ].filter((segment) => segment.share > 0);

  return (
    <span className={[styles.outcomes, className].filter(Boolean).join(" ")}>
      <svg className={styles.bar} width="100%" height="12" aria-hidden="true" focusable="false">
        <rect width="100%" height="100%" className={styles.track} />
        {segments.map(({ key, from: start, share }) => (
          <svg key={key} x={`${start}%`} width={`${share}%`} height="100%">
            <rect width="100%" height="100%" className={styles[key]} />
          </svg>
        ))}
        {segments.slice(1).map(({ key, from: start }) => (
          <line key={key} x1={`${start}%`} x2={`${start}%`} y1="0" y2="100%" className={styles.gap} />
        ))}
      </svg>
      <span className={styles.counts}>
        {OUTCOMES.map(({ key, word, icon }) => (
          <span key={key} className={styles.count}>
            <Icon name={icon} className={styles.glyph} />
            {counts[key]}
            <span className={styles.hidden}> {word}</span>
          </span>
        ))}
      </span>
    </span>
  );
}
