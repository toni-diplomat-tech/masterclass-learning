"use client";
// PROTOTYPE, throwaway. Small pieces the variants share (#85's HeatCell, OutcomeBar, AnswerCell, StatTile, Meter, EmptyState).
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { workshopLabel } from "@/lib/format";
import type { Cell } from "../host-control/sim";
import { heatRanges, heatStep, total, type Data, type Steps, type Tally, type Workshop } from "./data";
import s from "./results.module.scss";

const PATHS = {
  check: "M5 12.5l4.5 4.5L19 7.5",
  cross: "M6 6l12 12M18 6L6 18",
  minus: "M6 12h12",
  later: "M5 15a7 7 0 0 1 13-2M19 7v6h-6",
  star: "M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z",
  recap: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  out: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  bars: "M5 20V10M12 20V4M19 20v-7",
  warn: "M12 4l9 16H3zM12 10v4M12 17v.5",
} as const;

export function Icon({ name, size = 16, solid = false }: { name: keyof typeof PATHS; size?: number; solid?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={solid ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}

export const Hidden = ({ children }: { children: ReactNode }) => <span className={s.hidden}>{children}</span>;

/** Links between the prototype's "pages": they live in the query, so Back, Forward and reload work. */
export function useHref() {
  const params = useSearchParams();
  return (changes: Record<string, string | number | null>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, String(value));
    }
    return `?${next.toString()}`;
  };
}

export function useLinks() {
  const href = useHref();
  return {
    results: href({ view: null, w: null, q: null, p: null }),
    session: (w: number) => href({ view: "session", w, q: null, p: null }),
    question: (w: number, q: number) => href({ view: "question", w, q, p: null }),
    participant: (p: number) => href({ view: "participant", p, w: null, q: null }),
  };
}

export const LIVE = "/prototype/host-control?m=4&tab=live";

export const pct = (value: number | null) => (value === null ? "–" : `${value}%`);
export const title = (w: Workshop) => workshopLabel(w.number, w.title);
export const attended = (w: Workshop) => `${w.attending.length} of ${w.people.length}`;

export function useSteps(): Steps {
  return useSearchParams().get("steps") === "top" ? "top" : "equal";
}

type HeatCellProps = {
  accuracy: number | null;
  perfect?: boolean;
  partOf?: { could: number; of: number };
  bare?: boolean;
  /** What "–" means, for screen readers. */
  none?: string;
};

/** A value and its shade. `null` is "–" with no fill. */
export function HeatCell({ accuracy, perfect = false, partOf, bare = false, none = "Not attended" }: HeatCellProps) {
  const steps = useSteps();
  if (accuracy === null) {
    return (
      <span className={s.heat}>
        <span aria-hidden>–</span>
        <Hidden>{none}</Hidden>
      </span>
    );
  }
  return (
    <span className={s.heat} data-step={heatStep(accuracy, steps)}>
      <span className={s.figure}>
        {accuracy}
        {!bare && "%"}
        {perfect && (
          <span className={s.star}>
            <Icon name="star" size={11} solid />
            <Hidden>Perfect score</Hidden>
          </span>
        )}
      </span>
      {partOf && (
        <small>
          {partOf.could} of {partOf.of}
          <Hidden> Questions, joined later</Hidden>
        </small>
      )}
    </span>
  );
}

export function HeatLegend() {
  const steps = useSteps();
  return (
    <ul className={s.legend} aria-label="Accuracy shades">
      {heatRanges(steps).map((range, i) => (
        <li key={range}>
          <i className={s.swatch} data-step={i + 1} />
          {range}
        </li>
      ))}
      <li>
        <Icon name="star" size={12} solid /> Perfect score
      </li>
      <li>
        <b>1 of 10</b> joined during the Session
      </li>
      <li>
        <b>–</b> Not attended
      </li>
    </ul>
  );
}

const GLYPH: Partial<Record<Cell, keyof typeof PATHS>> = { correct: "check", wrong: "cross", timeout: "minus", joinedLater: "later" };
export const WORD: Partial<Record<Cell, string>> = { correct: "Correct", wrong: "Incorrect", timeout: "Timed out", joinedLater: "Joined later" };

export function AnswerCell({ state, strip = false }: { state: Cell; strip?: boolean }) {
  const glyph = GLYPH[state];
  return (
    <span className={s.answer} data-state={state} data-strip={strip}>
      {glyph && <Icon name={glyph} size={13} />}
      <Hidden>{WORD[state]}</Hidden>
    </span>
  );
}

export const AnswerLegend = () => (
  <ul className={s.legend} aria-label="Answers">
    {(["correct", "wrong", "timeout", "joinedLater"] as const).map((state) => (
      <li key={state}>
        <span className={s.answer} data-state={state} data-strip="true">
          <Icon name={GLYPH[state] ?? "check"} size={12} />
        </span>
        {WORD[state]}
      </li>
    ))}
  </ul>
);

/** Always Correct, Incorrect, Timed out: solid, outlined, hollow and dashed. Percent attributes, so no inline style. */
export function OutcomeBar({ t, counts = true }: { t: Tally; counts?: boolean }) {
  const all = total(t);
  const parts = [
    { key: "correct", value: t.correct, from: 0, glyph: "check" },
    { key: "wrong", value: t.wrong, from: t.correct, glyph: "cross" },
    { key: "timeout", value: t.timeout, from: t.correct + t.wrong, glyph: "minus" },
  ] as const;
  const share = (n: number) => `${(100 * n) / all}%`;
  return (
    <span className={s.outcome}>
      <svg className={s.outcomeBar} width="100%" height="14" aria-hidden>
        {all === 0 && <rect width="100%" height="100%" className={s.noBar} />}
        {parts
          .filter(({ value }) => value > 0)
          .map(({ key, value, from }) => (
            <g key={key}>
              <svg x={share(from)} width={share(value)} height="14">
                <rect width="100%" height="100%" data-state={key} />
              </svg>
              {from > 0 && <line x1={share(from)} x2={share(from)} y1="0" y2="14" className={s.gap} />}
            </g>
          ))}
      </svg>
      {counts && (
        <span className={s.counts}>
          {parts.map(({ key, value, glyph }) => (
            <span key={key}>
              <Icon name={glyph} size={12} />
              {value}
              <Hidden> {WORD[key]}</Hidden>
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

export const Meter = ({ value, max, tone = "neutral" }: { value: number; max: number; tone?: "neutral" | "correct" | "wrong" | "timeout" }) => (
  <svg className={s.meter} width="100%" height="8" aria-hidden>
    <rect width="100%" height="100%" rx="4" />
    {value > 0 && <rect width={`${(100 * value) / (max || 1)}%`} height="100%" rx="4" data-tone={tone} />}
  </svg>
);

export function Tile({ label, value, hint, meter }: { label: string; value: ReactNode; hint?: ReactNode; meter?: [number, number] }) {
  return (
    <div className={s.tile}>
      <span>{label}</span>
      <b>{value}</b>
      {meter && <Meter value={meter[0]} max={meter[1]} />}
      {hint && <small>{hint}</small>}
    </div>
  );
}

/** The four tiles, the same content in every variant. */
export function TopTiles({ d }: { d: Data }) {
  const links = useLinks();
  const { hardest } = d;
  return (
    <>
      <Tile label="Participants" value={d.participants.length} />
      <Tile label="Sessions run" value={`${d.ended.length} / ${d.workshops.length}`} meter={[d.ended.length, d.workshops.length]} />
      <Tile label="Accuracy" value={pct(d.accuracy)} hint={`${d.tally.correct} of ${total(d.tally)}`} meter={[d.accuracy ?? 0, 100]} />
      <Tile
        label="Hardest Workshop"
        value={pct(hardest?.accuracy ?? null)}
        hint={hardest ? <Link href={links.session(hardest.number)}>{title(hardest)}</Link> : "Needs two Sessions to compare"}
      />
    </>
  );
}

type EmptyProps = { heading: string; text?: string; icon?: keyof typeof PATHS; action?: ReactNode; error?: boolean };

export function Empty({ heading, text, icon = "bars", action, error = false }: EmptyProps) {
  return (
    <div className={s.empty} role={error ? "alert" : undefined} data-error={error}>
      <Icon name={icon} size={28} />
      <h2>{heading}</h2>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export const Difficulty = ({ level }: { level: string }) => <span className={s.difficulty}>{level}</span>;

export const RecapLink = ({ nickname, text = false }: { nickname: string; text?: boolean }) => (
  <Link className={text ? s.button : s.iconLink} href="/prototype/results/recap" target="_blank" title={text ? undefined : "Open Recap"}>
    <Icon name="recap" size={17} />
    {text ? "Open Recap" : <Hidden>Recap of {nickname}</Hidden>}
    <Hidden> (opens in a new tab)</Hidden>
  </Link>
);

/** A Lesson's own page, outside the app. */
export const LessonLink = ({ lesson }: { lesson: string }) => (
  <a href="https://example.com/" target="_blank" rel="noreferrer">
    {lesson} <Icon name="out" size={12} />
    <Hidden>(opens in a new tab)</Hidden>
  </a>
);
