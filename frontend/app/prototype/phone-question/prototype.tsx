"use client";
// PROTOTYPE, throwaway (branch prototype/phone-question). Never merge to main.

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Countdown } from "@/components/countdown";
import { OptionTile, OptionTiles } from "@/components/option-tile";
import { countdownState } from "@/lib/countdown";
import styles from "./prototype.module.scss";

type Difficulty = "Easy" | "Medium" | "Hard";

const SHORT = {
  workshopTitle: "Unit tests",
  number: 2,
  questionCount: 5,
  difficulty: "Medium" as Difficulty,
  text: "Which of these makes a unit test fast?",
  options: ["It runs in memory", "It talks to the real database", "It sleeps between steps", "It calls a remote API"],
};

const LONG = {
  workshopTitle: "Test doubles and other ways to isolate the code under test",
  number: 4,
  questionCount: 10,
  difficulty: "Hard" as Difficulty,
  text: "You replace a payment gateway with a hand-written class that records every call so the test can assert on them afterwards. Which kind of test double is that?",
  options: [
    "A stub, because it returns canned answers to the calls the code makes",
    "A spy, because it records the calls so the test can check them afterwards",
    "A fake, because it is a working but simplified implementation of the gateway",
    "A dummy, because it is only passed around and never actually used",
  ],
};

type Q = typeof SHORT;

const VARIANTS = {
  A: "Progress bar + one line",
  B: "Big step counter",
  C: "Tag row above the text",
  D: "WINNER: A's progress bar + B's Difficulty tag",
} as const;
type VariantKey = keyof typeof VARIANTS;
const KEYS = Object.keys(VARIANTS) as VariantKey[];

const LEVEL: Record<Difficulty, number> = { Easy: 1, Medium: 2, Hard: 3 };

/** A ticking fake countdown, looping 20 → 0 so hurry and time up show too. */
function useFakeCountdown() {
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(start);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, []);
  const cycle = 24_000;
  const deadline = start + 20_000 + Math.floor((now - start) / cycle) * cycle;
  return countdownState(deadline, now, 5);
}

export function PhoneQuestionPrototype({ variant, long }: { variant: string; long: boolean }) {
  const key: VariantKey = (KEYS as string[]).includes(variant) ? (variant as VariantKey) : "A";
  const question = long ? LONG : SHORT;
  const countdown = useFakeCountdown();
  const [chosen, setChosen] = useState<number | null>(null);

  const meta = {
    A: <MetaA question={question} countdown={<Countdown state={countdown} />} />,
    B: <MetaB question={question} countdown={<Countdown state={countdown} />} />,
    C: <MetaC question={question} countdown={<Countdown state={countdown} />} />,
    D: <MetaD question={question} countdown={<Countdown state={countdown} />} />,
  }[key];

  return (
    <div className={styles.shell} data-surface="phone">
      <header className={styles.header}>
        <span className={styles.mark} aria-label="Masterclass Quiz">
          <span className={styles.prompt}>&gt;</span>
          <span className={styles.cursor} />
        </span>
        <span className={styles.nickname} data-testid="nickname">
          Curious Otter
        </span>
      </header>

      <div className={styles.pinned}>{meta}</div>

      <main className={styles.scroll}>
        <h2 className={styles.questionText}>{question.text}</h2>
        <OptionTiles>
          {question.options.map((text, index) => (
            <OptionTile
              key={index}
              testId="option"
              position={index + 1}
              state={chosen === index + 1 ? "selected" : "idle"}
              disabled={chosen !== null}
              onChoose={() => setChosen(index + 1)}
            >
              {text}
            </OptionTile>
          ))}
        </OptionTiles>
        {chosen !== null && <p className={styles.footer}>Answer locked</p>}
      </main>

      <Switcher current={key} long={long} onReset={() => setChosen(null)} />
    </div>
  );
}

/** A: a segmented progress bar (Question n of N) across the top, then Workshop · Difficulty on one line, countdown right. */
function MetaA({ question, countdown }: { question: Q; countdown: ReactNode }) {
  return (
    <div className={styles.metaA}>
      <div className={styles.segments} aria-label={`Question ${question.number} of ${question.questionCount}`}>
        {Array.from({ length: question.questionCount }, (_, i) => (
          <span key={i} className={i < question.number ? styles.segmentDone : styles.segment} />
        ))}
      </div>
      <div className={styles.metaRow}>
        <div className={styles.metaText}>
          <span className={styles.workshop}>{question.workshopTitle}</span>
          <span className={styles.subline}>
            <span className={styles.mono}>
              {question.number}/{question.questionCount}
            </span>
            <span aria-hidden="true">·</span>
            <Bars level={LEVEL[question.difficulty]} />
            {question.difficulty}
          </span>
        </div>
        {countdown}
      </div>
    </div>
  );
}

/** D (chosen): A's segmented progress bar, then Workshop title over "2/5" + B's Difficulty tag, countdown right. */
function MetaD({ question, countdown }: { question: Q; countdown: ReactNode }) {
  return (
    <div className={styles.metaA}>
      <div className={styles.segments} aria-label={`Question ${question.number} of ${question.questionCount}`}>
        {Array.from({ length: question.questionCount }, (_, i) => (
          <span key={i} className={i < question.number ? styles.segmentDone : styles.segment} />
        ))}
      </div>
      <div className={styles.metaRow}>
        <div className={styles.metaText}>
          <span className={styles.workshop}>{question.workshopTitle}</span>
          <span className={styles.subline}>
            <span className={styles.mono}>
              {question.number}/{question.questionCount}
            </span>
            <span className={`${styles.difficultyTag} ${styles[`level${LEVEL[question.difficulty]}`]}`}>{question.difficulty}</span>
          </span>
        </div>
        {countdown}
      </div>
    </div>
  );
}

/** B: a big mono step counter on the left, Workshop and Difficulty stacked small beside it, countdown right. */
function MetaB({ question, countdown }: { question: Q; countdown: ReactNode }) {
  return (
    <div className={styles.metaRow}>
      <div className={styles.step}>
        <span className={styles.stepNumber}>{question.number}</span>
        <span className={styles.stepOf}>/{question.questionCount}</span>
      </div>
      <div className={styles.metaText}>
        <span className={styles.workshop}>{question.workshopTitle}</span>
        <span className={`${styles.difficultyTag} ${styles[`level${LEVEL[question.difficulty]}`]}`}>{question.difficulty}</span>
      </div>
      {countdown}
    </div>
  );
}

/** C: countdown left, a row of small outlined tags (n/N, Difficulty dots) right; the Workshop title as a muted eyebrow. */
function MetaC({ question, countdown }: { question: Q; countdown: ReactNode }) {
  return (
    <div className={styles.metaRow}>
      {countdown}
      <div className={styles.metaTextRight}>
        <span className={styles.eyebrow}>{question.workshopTitle}</span>
        <span className={styles.tags}>
          <span className={styles.tag}>
            <span className={styles.mono}>
              Q{question.number}/{question.questionCount}
            </span>
          </span>
          <span className={styles.tag}>
            <Dots level={LEVEL[question.difficulty]} />
            {question.difficulty}
          </span>
        </span>
      </div>
    </div>
  );
}

/** Three signal bars, `level` of them filled. */
function Bars({ level }: { level: number }) {
  return (
    <span className={styles.bars} aria-hidden="true">
      {[1, 2, 3].map((n) => (
        <span key={n} className={n <= level ? styles.barOn : styles.bar} />
      ))}
    </span>
  );
}

/** Three dots, `level` of them filled. */
function Dots({ level }: { level: number }) {
  return (
    <span className={styles.dots} aria-hidden="true">
      {[1, 2, 3].map((n) => (
        <span key={n} className={n <= level ? styles.dotOn : styles.dot} />
      ))}
    </span>
  );
}

/** The floating prototype bar: ← variant →, plus a long-text toggle and a reset. Dev only. */
function Switcher({ current, long, onReset }: { current: VariantKey; long: boolean; onReset: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const go = (variant: VariantKey, nextLong = long) =>
    router.replace(`${pathname}?variant=${variant}${nextLong ? "&long=1" : ""}`, { scroll: false });
  const step = (delta: number) => go(KEYS[(KEYS.indexOf(current) + delta + KEYS.length) % KEYS.length]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea, [contenteditable]")) return;
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (process.env.NODE_ENV === "production") return null;
  return (
    <div className={styles.switcher}>
      <button type="button" onClick={() => step(-1)} aria-label="Previous variant">
        ←
      </button>
      <span>
        {current} ({VARIANTS[current]})
      </span>
      <button type="button" onClick={() => step(1)} aria-label="Next variant">
        →
      </button>
      <button type="button" onClick={() => go(current, !long)}>
        {long ? "short" : "long"}
      </button>
      <button type="button" onClick={onReset}>
        reset
      </button>
    </div>
  );
}
