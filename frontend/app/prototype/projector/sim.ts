"use client";
// PROTOTYPE, throwaway. A fake live Masterclass: the scene and its awkward cases live in the URL, the clock in memory.
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { countdownState, hurrySecondsFor } from "@/lib/countdown";
import { WORKSHOPS } from "../back-office/model";

export const JOIN_CODE = "482913";
export const JOIN_HOST = "quiz.example.com";
export const SCENES = {
  loading: "Loading",
  draft: "Draft",
  join: "Before first Session",
  question: "Question",
  reveal: "Question Reveal",
  between: "Between Sessions",
  invite: "Between + invitation",
  closed: "Closed",
} as const;
export type Scene = keyof typeof SCENES;
const LIMIT = 15;
const REVEAL_PAUSE = 5;

const ADJECTIVES = ["Friendly", "Brave", "Quiet", "Swift", "Merry", "Curious", "Witty", "Mighty"];
const ANIMALS = ["Hedgehog", "Falcon", "Badger", "Heron", "Squirrel", "Bison", "Meerkat", "Otter"];

type Text = { text: string; options: string[]; correct: number };
const LONG_OPTION =
  "It replaces the real collaborator with one that records every call, so the test can check afterwards which methods ran, in which order and with which arguments";
const NORMAL: Text = {
  text: "Which test double checks how it was called?",
  options: ["A stub", "A mock", "A fake", "A dummy"],
  correct: 2,
};
const TEXTS: Record<string, Text> = {
  normal: NORMAL,
  two: { text: "A unit test may share state with the test that ran before it.", options: ["True", "False"], correct: 2 },
  long: {
    text: "A test passes on your machine but fails about once in ten runs on the build server, always at the same assertion on the order of two log lines. What is the most useful first step to take?",
    options: [
      "Run it again until it passes, and keep a list of the tests that need it",
      LONG_OPTION,
      "Find what the two log lines race on, and make the test wait for that instead of a fixed time",
      "Delete the assertion, because log lines are not behaviour",
    ],
    correct: 3,
  },
  // The Import file's limits: 2000 characters of Question, 1000 per option.
  max: {
    text: "Read this description of a test suite before you choose. ".repeat(40).slice(0, 2000),
    options: [1, 2, 3, 4].map((n) => `Option ${n}: ${LONG_OPTION}. `.repeat(9).slice(0, 1000)),
    correct: 1,
  },
};

export type Row = { participantId: number; rank: number; nickname: string; points: number };

function board(people: number, spread: number, ties: boolean): Row[] {
  const rows = Array.from({ length: people }, (_, i) => {
    const step = ties ? Math.floor(i / 4) : i;
    return {
      participantId: i,
      nickname: `${ADJECTIVES[(i * 3 + Math.floor(i / 8)) % 8]} ${ANIMALS[(i * 5) % 8]}`,
      points: Math.max(0, Math.round(spread * (1 - step / (people + 6)) ** 1.4)),
    };
  });
  return rows.map((row) => ({ ...row, rank: 1 + rows.filter((other) => other.points > row.points).length }));
}

function go(changes: Record<string, string | null>) {
  const next = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) next.delete(key);
    else next.set(key, value);
  }
  window.history.replaceState(null, "", `?${next.toString()}`);
}

export function useSim(qrSvg: string) {
  const params = useSearchParams();
  const get = (key: string, fallback: string) => params.get(key) ?? fallback;
  const scene = (Object.keys(SCENES) as Scene[]).find((key) => key === params.get("scene")) ?? "join";
  const people = Number(get("people", "24"));
  const textKey = get("text", "normal");
  // ?at=8&freeze=1 holds the clock at 8 seconds into the scene, for screenshots.
  const at = Number(get("at", "0"));
  const frozen = params.has("freeze");
  const playing = params.has("play");
  const [ticking, setTicking] = useState({ scene, seconds: at });
  const clock = ticking.scene === scene ? ticking.seconds : at;

  useEffect(() => {
    if (frozen) return;
    const tick = () => setTicking((now) => ({ scene, seconds: now.scene === scene ? now.seconds + 0.2 : at }));
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [scene, frozen, at]);

  useEffect(() => {
    const after: Partial<Record<Scene, [number, Scene]>> = {
      join: [6, "question"],
      question: [LIMIT + 0.5, "reveal"],
      reveal: [REVEAL_PAUSE, "between"],
      between: [6, "invite"],
      invite: [6, "closed"],
    };
    const next = after[scene];
    if (playing && next && clock >= next[0]) go({ scene: next[1] });
  });

  const text = TEXTS[textKey] ?? NORMAL;
  const timedOut = Math.round(people * 0.08);
  const answered = scene === "reveal" ? people - timedOut : Math.min(people - timedOut, Math.round((people * clock) / 11));
  const share = [0.58, 0.2, 0.16, 0.06];
  const options = text.options.map((option, i) => ({
    position: i + 1,
    text: option,
    correct: i + 1 === text.correct,
    answers: Math.floor((people - timedOut) * (share[(i + 1 - text.correct + 4) % 4] ?? 0)),
  }));
  // Rounding leftovers go to the correct option, so the counts add up.
  const counted = options.reduce((sum, option) => sum + option.answers, 0);
  for (const option of options) if (option.correct) option.answers += people - timedOut - counted;

  return {
    scene,
    go,
    playing,
    textKey,
    people,
    clock,
    qrSvg,
    offline: params.has("offline"),
    ties: params.has("ties"),
    variant: get("variant", "D"),
    showBar: params.get("bar") !== "0",
    masterclass: params.has("longname") ? "Platform, data and mobile teams, autumn 2026, second group of three" : "Dev team 2026",
    course: "Testing Fundamentals",
    workshop: `02 ${WORKSHOPS[1]}`,
    nextWorkshop: scene === "join" ? `01 ${WORKSHOPS[0]}` : `03 ${WORKSHOPS[2]}`,
    question: { text: text.text, options, number: 3, of: 8, difficulty: "Medium" },
    countdown: countdownState(LIMIT * 1000, clock * 1000, hurrySecondsFor(0, LIMIT * 1000)),
    left: Math.max(0, 1 - clock / LIMIT),
    answered,
    timedOut,
    session: board(people, 6240, params.has("ties")),
    total: board(people, 27480, params.has("ties")),
  };
}
export type Sim = ReturnType<typeof useSim>;
