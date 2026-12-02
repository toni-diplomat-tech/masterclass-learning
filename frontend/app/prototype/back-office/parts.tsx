"use client";
// PROTOTYPE, throwaway. Small pieces the variants share; layouts are deliberately not shared.
import { useState, type ReactNode } from "react";
import { COURSES, NICKNAMES, steps, tabAvailable, WORKSHOPS, type Masterclass, type P, type Status, type Tab } from "./model";
import s from "./prototype.module.scss";

const PATHS = {
  screen: "M3 4h18v12H3zM8 20h8M12 16v4",
  book: "M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM4 21V5M9 8h7",
  menu: "M4 6h16M4 12h16M4 18h16",
  plus: "M12 5v14M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3",
  play: "M8 5l11 7-11 7z",
  out: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  rail: "M3 4h18v16H3zM9 4v16",
  back: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  pulse: "M3 12h4l3-8 4 16 3-8h4",
  bars: "M5 20V10M12 20V4M19 20v-7",
  minus: "M6 12h12",
  upload: "M12 16V4M7 9l5-5 5 5M4 16v4h16v-4",
  file: "M6 3h8l4 4v14H6zM14 3v4h4",
  alert: "M12 4l9 16H3zM12 10v4M12 17v.5",
  copy: "M8 8h12v12H8zM16 8V4H4v12h4",
  close: "M6 6l12 12M18 6L6 18",
  down: "M5 9l7 7 7-7",
  exit: "M10 4H4v16h6M15 8l4 4-4 4M19 12H9",
};
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}

type BtnProps = {
  children?: ReactNode;
  onClick?: () => void;
  kind?: "plain" | "primary" | "ghost" | "danger";
  disabled?: boolean;
  title?: string;
  icon?: IconName;
  submit?: boolean;
};
export function Btn({ children, onClick, kind = "plain", disabled, title, icon, submit }: BtnProps) {
  return (
    <button type={submit ? "submit" : "button"} className={`${s.btn} ${s[kind]}`} onClick={onClick} disabled={disabled} title={title} aria-label={children ? undefined : title}>
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  );
}

export const StatusPill = ({ status }: { status: Status }) => (
  <span className={`${s.pill} ${s[`is${status}`]}`}>
    <i />
    {status}
  </span>
);

export function Ring({ value, total, label, size = 56 }: { value: number; total: number; label: string; size?: number }) {
  const length = 2 * Math.PI * 24;
  return (
    <span className={s.ring}>
      <svg width={size} height={size} viewBox="0 0 56 56" aria-hidden>
        <circle cx="28" cy="28" r="24" className={s.ringTrack} />
        {value > 0 && (
          <circle cx="28" cy="28" r="24" className={s.ringValue} strokeDasharray={`${(value / total) * length} ${length}`} transform="rotate(-90 28 28)" />
        )}
      </svg>
      <b>{label}</b>
    </span>
  );
}

/** One segment per Workshop. */
export const Segments = ({ m }: { m: Masterclass }) => (
  <span className={s.segments} role="img" aria-label={`${m.done} of ${WORKSHOPS.length} Sessions ended`}>
    {steps(m).map((w) => (
      <i key={w.number} data-step={w.step} />
    ))}
  </span>
);

export const Tile = ({ label, value }: { label: string; value: ReactNode }) => (
  <div className={s.tile}>
    <span>{label}</span>
    <b>{value}</b>
  </div>
);

const TABS: { tab: Tab; label: string; icon: IconName }[] = [
  { tab: "overview", label: "Overview", icon: "grid" },
  { tab: "live", label: "Live", icon: "pulse" },
  { tab: "results", label: "Results", icon: "bars" },
];
export function Tabs({ p, m, look }: { p: P; m: Masterclass; look: "underline" | "segmented" | "dock" }) {
  return (
    <nav className={`${s.tabs} ${s[look]}`} aria-label="Masterclass">
      {TABS.map(({ tab, label, icon }) => (
        <button key={tab} type="button" aria-current={p.tab === tab ? "page" : undefined} disabled={!tabAvailable(m, tab)} onClick={() => p.show(m.id, tab)}>
          {look === "dock" && <Icon name={icon} />}
          {label}
          {tab === "live" && m.status === "Open" && <i className={s.liveDot} />}
        </button>
      ))}
    </nav>
  );
}

export function Actions({ p, m }: { p: P; m: Masterclass }) {
  if (m.status === "Closed") return null;
  if (m.status === "Draft") {
    return (
      <>
        <Btn kind="primary" onClick={() => p.openIt(m.id)} disabled={p.open !== null}>
          Open Masterclass
        </Btn>
        {p.open && <small>Close {p.open.name} first.</small>}
      </>
    );
  }
  return (
    <>
      <Btn icon="out" onClick={() => window.alert("Opens the Projector screen in a new window")}>
        Projector screen
      </Btn>
      <Btn kind="danger" onClick={() => p.close(m.id)} disabled={m.running} title={m.running ? "A Session is running" : undefined}>
        Close Masterclass
      </Btn>
    </>
  );
}

export function NewForm({ p }: { p: P }) {
  const [name, setName] = useState("");
  const [course, setCourse] = useState(COURSES[0] ?? "");
  return (
    <form
      className={s.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim()) p.create(name.trim(), course);
      }}
    >
      <label>
        Name
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Dev team 2026" required />
      </label>
      <fieldset>
        <legend>Course</legend>
        {COURSES.map((title) => (
          <label key={title} className={s.choice}>
            <input type="radio" name="course" checked={course === title} onChange={() => setCourse(title)} />
            <span>
              <b>{title}</b>
              <small>5 Workshops · 96 Questions</small>
            </span>
          </label>
        ))}
      </fieldset>
      <div className={s.row}>
        <Btn kind="primary" submit>
          Create Masterclass
        </Btn>
        <Btn kind="ghost" onClick={p.cancelNew}>
          Cancel
        </Btn>
      </div>
    </form>
  );
}

const OUTCOMES = ["correct", "correct", "wrong", "correct", "timeout", "correct", "wrong"];
const MARK: Record<string, string> = { correct: "✓", wrong: "✗", timeout: "–", answered: "•", waiting: "·", empty: "" };
const QUESTIONS = Array.from({ length: 10 }, (_, i) => i);

function cellState(row: number, question: number, running: boolean): string {
  if (!running || question > 4) return "empty";
  if (question === 4) return row % 2 ? "waiting" : "answered";
  return OUTCOMES[(row * 3 + question * 2) % 7] ?? "correct";
}

/** SKETCH of the live grid, only for realistic density: the Host control screen has its own prototype ticket. */
export function LiveSketch({ m }: { m: Masterclass }) {
  return (
    <>
      <div className={s.tiles}>
        <Tile label="Connected" value={`${Math.max(0, m.participants - 1)} / ${m.participants}`} />
        <Tile label="Answered" value={m.running ? `12 / ${m.participants}` : "–"} />
        <Tile label="Accuracy" value={m.running ? "61%" : "–"} />
      </div>
      <div className={s.scroller}>
        <table className={s.heat}>
          <thead>
            <tr>
              <th>Participant</th>
              {QUESTIONS.map((q) => (
                <th key={q}>{q + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {NICKNAMES.slice(0, m.participants).map((nickname, row) => (
              <tr key={nickname}>
                <th>{nickname}</th>
                {QUESTIONS.map((q) => {
                  const state = cellState(row, q, m.running);
                  return (
                    <td key={q}>
                      <span data-state={state}>{MARK[state]}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** SKETCH of Results: its contents are decided in their own ticket. */
export function ResultsSketch({ m }: { m: Masterclass }) {
  return (
    <div className={s.card}>
      <h3>Accuracy by Workshop</h3>
      {steps(m).map((w) => (
        <div key={w.number} className={s.barRow}>
          <span>
            {w.number}. {w.title}
          </span>
          <svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden>
            <rect width="100" height="8" className={s.barTrack} />
            <rect width={w.accuracy ?? 0} height="8" className={s.barValue} />
          </svg>
          <b>{w.accuracy === null ? "–" : `${w.accuracy}%`}</b>
        </div>
      ))}
    </div>
  );
}
