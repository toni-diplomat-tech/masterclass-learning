// PROTOTYPE, throwaway. Invented but plausible Results data: same scenario in, same numbers out.
import type { Cell } from "../host-control/sim";

export type Scenario = {
  label: string;
  status: "Draft" | "Open" | "Closed";
  people: number;
  ended: number;
  running?: boolean;
  /** How well the group does on average, 0..1. */
  level?: number;
  /** The first Session ran before anybody had joined. */
  nobodyIn?: number;
  show?: "loading" | "error";
};

export const SCENARIOS: Record<string, Scenario> = {
  full: { label: "60 people × 7", status: "Closed", people: 60, ended: 7 },
  small: { label: "10 people × 7", status: "Closed", people: 10, ended: 7 },
  strong: { label: "60, strong group", status: "Closed", people: 60, ended: 7, level: 0.86 },
  weak: { label: "60, weak group", status: "Closed", people: 60, ended: 7, level: 0.48 },
  running: { label: "Open, Session 4 running", status: "Open", people: 24, ended: 3, running: true },
  fresh: { label: "Open, no ended Session", status: "Open", people: 24, ended: 0 },
  first: { label: "Open, first Session running", status: "Open", people: 24, ended: 0, running: true },
  one: { label: "Open, one ended Session", status: "Open", people: 24, ended: 1 },
  early: { label: "Closed after 4 of 7", status: "Closed", people: 18, ended: 4 },
  nobody: { label: "Session 1 with nobody in it", status: "Closed", people: 12, ended: 7, nobodyIn: 1 },
  none: { label: "Closed, no Session ran", status: "Closed", people: 12, ended: 0 },
  draft: { label: "Draft", status: "Draft", people: 0, ended: 0 },
  loading: { label: "Loading", status: "Closed", people: 60, ended: 7, show: "loading" },
  error: { label: "Failed to load", status: "Closed", people: 60, ended: 7, show: "error" },
};

const TITLES = [
  "Unit tests",
  "Test doubles",
  "Integration tests",
  "End-to-end tests",
  "Test design techniques",
  "Testing in a delivery pipeline",
  "Flaky tests",
];
const COUNTS = [10, 10, 8, 12, 10, 20, 10];
// How hard each Workshop turned out, in Accuracy.
const SHIFT = [0.1, 0.02, 0.05, -0.14, 0.03, -0.06, 0.06];
const DIFFICULTIES = ["Easy", "Easy", "Medium", "Medium", "Hard"] as const;
const ADJECTIVES = ["Brave", "Curious", "Friendly", "Quiet", "Speedy", "Witty", "Calm", "Plucky", "Patient", "Zesty"];
const ANIMALS = ["Otter", "Squirrel", "Fox", "Hedgehog", "Heron", "Cheetah", "Owl", "Meerkat", "Lynx", "Penguin", "Seal"];
const TEXTS = [
  "What makes a unit test fast enough to run on every save?",
  "Which test double checks how it was called?",
  "When should a test use the real database instead of a fake, given that both would pass the same assertions today and the fake is twenty times faster?",
  "What is the main risk of asserting on private state?",
  "Which of these belongs in the arrange step?",
];
const OPTIONS = [
  "It touches no network or disk",
  "It runs in a real browser against a deployed copy of the application, with seeded data and a fresh user",
  "It has no assertions",
  "It shares state with the other tests",
];
const LESSONS = ["Writing your first test", "Naming and structure", "Choosing what to assert", "Keeping tests independent"];

/** Stable pseudo-random 0..1. */
function noise(a: number, b: number, c: number): number {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263) ^ Math.imul(c + 13, 1103515245);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

const percent = (part: number, whole: number) => (whole === 0 ? null : Math.round((100 * part) / whole));

export type Tally = { correct: number; wrong: number; timeout: number };
export const total = (t: Tally) => t.correct + t.wrong + t.timeout;
export const accuracyOf = (t: Tally) => percent(t.correct, total(t));
const sum = (parts: Tally[]): Tally => ({
  correct: parts.reduce((n, t) => n + t.correct, 0),
  wrong: parts.reduce((n, t) => n + t.wrong, 0),
  timeout: parts.reduce((n, t) => n + t.timeout, 0),
});
const tally = (cells: Cell[]): Tally => ({
  correct: cells.filter((c) => c === "correct").length,
  wrong: cells.filter((c) => c === "wrong").length,
  timeout: cells.filter((c) => c === "timeout").length,
});

function rank<T extends { points: number }>(rows: T[]): (T & { rank: number })[] {
  return rows.map((row) => Object.assign({}, row, { rank: 1 + rows.filter((other) => other.points > row.points).length }));
}

/** When each Participant joined: [Workshop, Question], both from 0. */
function joined(x: number, s: Scenario): [number, number] {
  if (s.nobodyIn) return [s.nobodyIn, 0];
  if (x === 3) return [1, 9];
  if (x === 6 || (x > 6 && x % 17 === 0)) return [2, 0];
  return x === 23 ? [3, 5] : [0, 0];
}

function stateOf(w: number, s: Scenario): "ended" | "running" | "todo" | "missed" {
  if (w < s.ended) return "ended";
  if (s.status === "Closed") return "missed";
  return w === s.ended && s.running ? "running" : "todo";
}

function outcome(x: number, w: number, q: number, s: Scenario): Cell {
  const [fromW, fromQ] = joined(x, s);
  if (w < fromW || (w === fromW && q < fromQ)) return "joinedLater";
  // Somebody who left after the third Workshop: the server records Timed out for them, as it does today.
  if (x === 8 && w > 2) return "timeout";
  if (x === 1 && w < 3) return "correct";
  const ability = (noise(x, 1, 91) + noise(x, 2, 92) + noise(x, 3, 93) - 1.5) * 0.42;
  const hard = { Easy: 0.1, Medium: 0, Hard: -0.16 }[DIFFICULTIES[q % 5] ?? "Medium"];
  const chance = (s.level ?? 0.68) + (SHIFT[w] ?? 0) + hard + ability + (noise(q, w, 55) - 0.5) * 0.3;
  if (noise(x, q, w + 200) > 0.955) return "timeout";
  return noise(x, q, w) < Math.min(0.98, Math.max(0.04, chance)) ? "correct" : "wrong";
}

function optionsOf(q: number, w: number, t: Tally) {
  const right = Math.floor(noise(q, w, 31) * 4);
  const options = OPTIONS.map((text, o) => ({ text, right: o === right, chosen: o === right ? t.correct : 0 }));
  const others = options.filter((o) => !o.right);
  for (let i = 0; i < t.wrong; i++) {
    const option = others[Math.min(2, Math.floor(noise(i, q, w + 400) ** 1.7 * 3))];
    if (option) option.chosen += 1;
  }
  return options;
}

function workshop(title: string, w: number, s: Scenario, people: { id: number; nickname: string }[]) {
  const state = stateOf(w, s);
  const size = state === "ended" ? (COUNTS[w] ?? 10) : 0;
  const base = people.map(({ id, nickname }) => {
    const cells = Array.from({ length: size }, (_, q) => outcome(id - 1, w, q, s));
    const t = tally(cells);
    return {
      id,
      nickname,
      cells,
      tally: t,
      could: total(t),
      accuracy: accuracyOf(t),
      perfect: size > 0 && t.correct === size,
      points: cells.reduce((n, c, q) => n + (c === "correct" ? 100 * (1 + (q % 3)) + Math.round(noise(id, q, w + 70) * 100) : 0), 0),
    };
  });
  const questions = Array.from({ length: size }, (_, q) => {
    const t = tally(base.map((x) => x.cells[q] ?? "empty"));
    return {
      number: q + 1,
      text: TEXTS[(q + w) % TEXTS.length] ?? "",
      difficulty: DIFFICULTIES[q % 5] ?? ("Medium" as const),
      lesson: LESSONS[Math.floor(noise(q, w, 8) * 4)] ?? "",
      options: optionsOf(q, w, t),
      tally: t,
      correct: accuracyOf(t),
    };
  });
  const lessons = [...new Set(questions.map((q) => q.lesson))]
    .map((lesson) => {
      const mine = questions.filter((q) => q.lesson === lesson);
      return { title: lesson, questions: mine.length, correct: accuracyOf(sum(mine.map((q) => q.tally))) };
    })
    .toSorted((a, b) => (a.correct ?? 101) - (b.correct ?? 101));
  const t = sum(base.map((x) => x.tally));
  return {
    number: w + 1,
    title,
    state,
    questions,
    lessons,
    people: base,
    attending: rank(base.filter((x) => x.could > 0)).toSorted((a, b) => b.points - a.points),
    tally: t,
    accuracy: accuracyOf(t),
    perfect: base.filter((x) => x.perfect).length,
  };
}

const NONE: Tally = { correct: 0, wrong: 0, timeout: 0 };

export function build(s: Scenario) {
  const people = Array.from({ length: s.people }, (_, x) => ({
    id: x + 1,
    nickname: `${ADJECTIVES[x % 10]} ${ANIMALS[(x * 3 + Math.floor(x / 10)) % 11]}`,
  }));
  const workshops = TITLES.map((title, w) => workshop(title, w, s, people));
  const participants = rank(
    people.map(({ id, nickname }, at) => {
      const mine = workshops.map((w) => ({
        workshop: w,
        could: w.people[at]?.could ?? 0,
        accuracy: w.people[at]?.accuracy ?? null,
        perfect: w.people[at]?.perfect ?? false,
        points: w.people[at]?.points ?? 0,
        cells: w.people[at]?.cells ?? [],
        rank: w.attending.find((a) => a.id === id)?.rank ?? null,
      }));
      const t = sum(workshops.map((w) => w.people[at]?.tally ?? NONE));
      return { id, nickname, mine, tally: t, accuracy: accuracyOf(t), points: mine.reduce((n, m) => n + m.points, 0) };
    }),
  ).toSorted((a, b) => a.rank - b.rank || a.nickname.localeCompare(b.nickname));

  const all = sum(workshops.map((w) => w.tally));
  const ended = workshops.filter((w) => w.state === "ended");
  const counted = ended.filter((w) => w.accuracy !== null);
  // With one Session there is nothing to compare.
  const hardest = counted.length < 2 ? null : counted.reduce((low, w) => ((w.accuracy ?? 0) < (low.accuracy ?? 0) ? w : low));
  return { scenario: s, participants, workshops, ended, tally: all, accuracy: accuracyOf(all), hardest };
}
export type Data = ReturnType<typeof build>;
export type Workshop = Data["workshops"][number];
export type Question = Workshop["questions"][number];
export type Participant = Data["participants"][number];
export type Sort = "rank" | "nickname" | "accuracy";

export function sorted(d: Data, by: Sort): Participant[] {
  if (by === "nickname") return d.participants.toSorted((a, b) => a.nickname.localeCompare(b.nickname));
  // Lowest first: the leaderboard already shows the top. No Accuracy at all goes last.
  if (by === "accuracy") return d.participants.toSorted((a, b) => (a.accuracy ?? 101) - (b.accuracy ?? 101));
  return d.participants;
}

export type Steps = "equal" | "top";
const FROM: Record<Steps, number[]> = { equal: [20, 40, 60, 80], top: [40, 60, 75, 90] };
export const heatStep = (accuracy: number, steps: Steps) => 1 + FROM[steps].filter((from) => accuracy >= from).length;
export const heatRanges = (steps: Steps) => [0, ...FROM[steps]].map((from, i) => `${from}–${(FROM[steps][i] ?? 101) - 1}%`);

/** The share of heatmap cells in each step: the check on the equal 20-point steps. */
export function spread(d: Data, steps: Steps): number[] {
  const values = d.participants.flatMap((x) => x.mine.flatMap((m) => (m.accuracy === null ? [] : [m.accuracy])));
  return [1, 2, 3, 4, 5].map((step) => percent(values.filter((v) => heatStep(v, steps) === step).length, values.length) ?? 0);
}
