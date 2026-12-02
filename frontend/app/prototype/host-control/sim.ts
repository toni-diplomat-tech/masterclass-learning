"use client";
// PROTOTYPE, throwaway. A fake live Masterclass driven by one clock: seconds since the Session started.
import { useEffect, useState } from "react";
import { WORKSHOPS, type Masterclass, type P } from "../back-office/model";

export const LIMIT = 12;
const PAUSE = 5;
const SLOT = LIMIT + PAUSE;
export type Mix = { easy: number; medium: number; hard: number };
export const AVAILABLE: Mix = { easy: 8, medium: 8, hard: 4 };
export const totalOf = (mix: Mix) => mix.easy + mix.medium + mix.hard;
export type Cell = "empty" | "waiting" | "answered" | "correct" | "wrong" | "timeout" | "joinedLater";
export type Phase = "before" | "question" | "reveal" | "between" | "closed";
type Session = { workshop: number; total: number; clock: number; stalled: boolean };

const FIRST = ["Curious", "Brave", "Quiet", "Swift", "Merry", "Calm", "Witty", "Bold"];
const SECOND = ["Otter", "Falcon", "Badger", "Heron", "Lynx", "Bison", "Magpie", "Marten"];
const TEXTS = [
  "What makes a unit test fast enough to run on every save?",
  "Which test double checks how it was called?",
  "When should a test use the real database instead of a fake?",
  "What is the main risk of asserting on private state?",
];
export const OPTIONS = ["It touches no network or disk", "It runs in a browser", "It has no assertions", "It shares state with others"];

/** Stable pseudo-random 0..1, so a Participant's history never changes between renders. */
function noise(a: number, b: number, c: number) {
  const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return x - Math.floor(x);
}

function outcome(row: number, q: number, workshop: number): "correct" | "wrong" | "timeout" {
  if (row === 10 || noise(row, q, workshop) > 0.94) return "timeout";
  return noise(row + 9, q, workshop) < 0.45 + noise(row, 0, 1) * 0.45 ? "correct" : "wrong";
}

const answerSecond = (row: number, q: number, workshop: number) => 2 + noise(row, q + 50, workshop) * 9.5;
const isRevealed = (cell: Cell) => cell === "correct" || cell === "wrong" || cell === "timeout";

function accuracyOf(cells: Cell[]): number | null {
  const counted = cells.filter(isRevealed).length;
  return counted ? Math.round((100 * cells.filter((c) => c === "correct").length) / counted) : null;
}

function phaseOf(m: Masterclass | null, session: Session | null, revealed: boolean): Phase {
  if (m?.status === "Closed") return "closed";
  if (m?.running) return revealed ? "reveal" : "question";
  return session ? "between" : "before";
}

function invitationHint(phase: Phase, connected: boolean): string {
  if (!connected) return "Reconnecting";
  if (phase === "before") return "Always shown before the first Session";
  return phase === "between" ? "Shown to the room between Sessions" : "Hidden during a Session";
}

export function useSim(p: P, m: Masterclass | null) {
  const [session, setSession] = useState<Session | null>({ workshop: 1, total: 8, clock: 8 * SLOT, stalled: false });
  const [paused, setPaused] = useState(false);
  const [connected, setConnected] = useState(true);
  const [shownAfter, setShownAfter] = useState<number | null>(null);
  const [lastMix, setLastMix] = useState<Mix>({ easy: 3, medium: 3, hard: 2 });
  const [sort, setSort] = useState<"joined" | "points">("joined");
  const running = m?.running ?? false;
  const ended = session !== null && session.clock >= session.total * SLOT;

  useEffect(() => {
    if (!running || paused || !connected) return;
    const id = setInterval(() => setSession((now) => now && (now.stalled ? now : { ...now, clock: now.clock + 1 })), 1000);
    return () => clearInterval(id);
  }, [running, paused, connected]);

  useEffect(() => {
    if (m && running && ended) p.endSession(m);
  });

  const within = session ? session.clock % SLOT : 0;
  const q = session ? Math.min(Math.floor(session.clock / SLOT), session.total - 1) : 0;
  const revealed = ended || (within >= LIMIT && !session?.stalled);
  const phase = phaseOf(m, session, revealed);

  function cell(row: number, index: number): Cell {
    if (!session || index > q) return "empty";
    if (row === 7 && session.workshop === 2 && index < 2) return "joinedLater";
    const result = outcome(row, index, session.workshop);
    if (index < q || revealed) return result;
    return result !== "timeout" && answerSecond(row, index, session.workshop) <= within ? "answered" : "waiting";
  }

  const participants = Array.from({ length: m?.participants ?? 0 }, (_, row) => {
    const cells = Array.from({ length: session?.total ?? 0 }, (__, index) => cell(row, index));
    const before = Array.from({ length: 8 }, (__, index) => outcome(row, index, (session?.workshop ?? 1) - 1));
    return {
      row,
      nickname: `${FIRST[row % 8]} ${SECOND[(row + Math.floor(row / 8)) % 8]}`,
      connected: row !== 4 && row !== 10,
      cells,
      points: cells.reduce((sum, c, i) => sum + (c === "correct" ? 600 + Math.round(noise(row, i, 5) * 400) : 0), 0),
      accuracy: accuracyOf(cells),
      previous: !session || session.workshop === 0 || row === 7 || row === 15 ? null : accuracyOf(before),
    };
  });
  if (sort === "points") participants.sort((a, b) => b.points - a.points);

  const all = participants.flatMap((x) => x.cells);
  const current = participants.map((x) => x.cells[q]);

  return {
    m,
    session,
    phase,
    participants,
    sort,
    setSort,
    connected,
    paused,
    lastMix,
    q,
    running,
    next: m?.status === "Open" && !running && m.done < WORKSHOPS.length ? m.done : null,
    seconds: Math.max(0, LIMIT - within),
    overdue: running && session?.stalled === true,
    text: TEXTS[q % TEXTS.length] ?? "",
    difficulty: ["Easy", "Medium", "Hard"][q % 3] ?? "Easy",
    tiles: {
      connected: participants.filter((x) => x.connected).length,
      answered: current.filter((c) => c === "answered" || c === "correct" || c === "wrong").length,
      of: current.filter((c) => c !== "joinedLater").length,
      accuracy: accuracyOf(all),
      correct: all.filter((c) => c === "correct").length,
      count: all.filter(isRevealed).length,
    },
    invitation: {
      shown: phase === "before" || (phase === "between" && session !== null && shownAfter === session.workshop),
      locked: phase !== "between" || !connected,
      why: invitationHint(phase, connected),
      // The switch only moves once the server's broadcast comes back.
      toggle() {
        const ending = session?.workshop ?? null;
        setTimeout(() => setShownAfter((was) => (was === ending ? null : ending)), 250);
      },
    },
    start(mix: Mix) {
      if (!m) return;
      setLastMix(mix);
      setShownAfter(null);
      setSession({ workshop: m.done, total: totalOf(mix), clock: 0, stalled: false });
      p.patch(m.id, { running: true });
    },
    resume: () => setSession((now) => now && { ...now, stalled: false }),
    close() {
      if (m) p.closeNow(m.id);
    },
    // Prototype bar only.
    scenario: {
      pause: () => setPaused(!paused),
      skip: () =>
        setSession((now) => {
          if (!now) return now;
          const at = now.clock % SLOT;
          return { ...now, stalled: false, clock: now.clock - at + (at < LIMIT ? LIMIT : SLOT) };
        }),
      toEnd: () => setSession((now) => now && { ...now, stalled: false, clock: now.total * SLOT }),
      stall: () => setSession((now) => now && { ...now, stalled: true, clock: now.clock - (now.clock % SLOT) + LIMIT }),
      connection: () => setConnected(!connected),
      before() {
        if (!m) return;
        setSession(null);
        p.patch(m.id, { done: 0, running: false, status: "Open" });
      },
      lastWorkshop() {
        if (!m) return;
        setSession({ workshop: 3, total: 8, clock: 8 * SLOT, stalled: false });
        p.patch(m.id, { done: 4, running: false, status: "Open" });
      },
      size() {
        if (m) p.patch(m.id, { participants: m.participants === 24 ? 60 : m.participants === 60 ? 6 : 24 });
      },
    },
  };
}
export type Sim = ReturnType<typeof useSim>;
export type Person = Sim["participants"][number];
