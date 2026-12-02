"use client";
// PROTOTYPE, throwaway. In-memory stand-in for the backend, plus URL state (variant, accent, page, m, tab, new). Extended for ../host-control.
import { useSearchParams } from "next/navigation";
import { useState } from "react";

export type Status = "Draft" | "Open" | "Closed";
export type Tab = "overview" | "live" | "results";
export type Masterclass = {
  id: number;
  name: string;
  course: string;
  status: Status;
  code: string | null;
  participants: number;
  done: number;
  running: boolean;
  created: string;
};

export const COURSE = "Testing Fundamentals";
export const COURSES = [COURSE, "Testing Fundamentals, part two"];
export const WORKSHOPS = ["Unit tests", "Test doubles", "Integration tests", "End-to-end tests", "Test design"];
const ACCURACY = [72, 64, 81, 58, 76];
export const NICKNAMES = [
  "Curious Otter", "Brave Falcon", "Quiet Badger", "Swift Heron", "Merry Lynx",
  "Calm Bison", "Witty Magpie", "Bold Marten", "Lucky Newt", "Gentle Moose",
];

const draft = { status: "Draft" as Status, code: null, participants: 0, done: 0, running: false };
const SEED: Masterclass[] = [
  { ...draft, id: 5, name: "Platform team 2026", course: COURSE, created: "1 Dec 2026" },
  { id: 4, name: "Dev team 2026", course: COURSE, status: "Open", code: "K7QX2M", participants: 24, done: 2, running: false, created: "30 Nov 2026" },
  { id: 3, name: "QA guild autumn", course: COURSE, status: "Closed", code: "H3PW9T", participants: 18, done: 5, running: false, created: "14 Oct 2026" },
  { id: 2, name: "New joiners September", course: COURSE, status: "Closed", code: "R8VN4C", participants: 9, done: 3, running: false, created: "8 Sep 2026" },
  { id: 1, name: "Pilot group", course: COURSE, status: "Closed", code: "B5DJ6F", participants: 12, done: 5, running: false, created: "2 Jun 2026" },
];

export type Step = "done" | "running" | "next" | "locked" | "missed";

function stepOf(m: Masterclass, index: number): Step {
  if (index < m.done) return "done";
  if (m.status === "Closed") return "missed";
  if (index > m.done) return "locked";
  return m.running ? "running" : "next";
}

export function steps(m: Masterclass) {
  return WORKSHOPS.map((title, i) => {
    const step = stepOf(m, i);
    return { title, number: i + 1, step, accuracy: step === "done" ? (ACCURACY[(i + m.id + 1) % 5] ?? 0) : null };
  });
}

export function averageAccuracy(m: Masterclass): number | null {
  const values = steps(m).flatMap((w) => (w.accuracy === null ? [] : [w.accuracy]));
  return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
}

export const STEP_LABEL: Record<Step, string> = {
  done: "Session ended",
  running: "Session running",
  next: "Next Workshop",
  locked: "Later",
  missed: "Not attended",
};

export function tabAvailable(m: Masterclass, tab: Tab): boolean {
  if (tab === "live") return m.status === "Open";
  return tab === "overview" || m.status !== "Draft";
}

export function usePrototype(home: "masterclasses" | "courses" = "masterclasses") {
  const params = useSearchParams();
  const [masterclasses, setMasterclasses] = useState(SEED);
  // Closed while its Live tab was up: the final snapshot stays on screen until the Host leaves it.
  const [justClosed, setJustClosed] = useState<number | null>(null);

  function go(changes: Record<string, string | null>) {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    window.history.pushState(null, "", `?${next.toString()}`);
  }

  const patch = (id: number, change: Partial<Masterclass>) =>
    setMasterclasses((all) => all.map((m) => (m.id === id ? { ...m, ...change } : m)));

  const current = masterclasses.find((m) => String(m.id) === params.get("m")) ?? null;
  const wanted = params.get("tab");
  const requested: Tab = wanted === "live" || wanted === "results" ? wanted : "overview";
  const tab: Tab = current && (tabAvailable(current, requested) || (requested === "live" && justClosed === current.id)) ? requested : "overview";

  return {
    masterclasses,
    open: masterclasses.find((m) => m.status === "Open") ?? null,
    current,
    tab,
    page: (params.get("page") ?? home) === "courses" ? "courses" : "masterclasses",
    creating: params.get("new") === "1",
    variant: params.get("variant") ?? "D",
    accent: params.get("accent") ?? "red",
    go,
    patch,
    justClosed,
    closeNow(id: number) {
      setJustClosed(id);
      patch(id, { status: "Closed" });
    },
    toList: () => go({ m: null, tab: null, page: "masterclasses", new: null, course: null, import: null }),
    toCourses: () => go({ m: null, tab: null, page: "courses", new: null, course: null, import: null }),
    show(id: number, to?: Tab) {
      // D: from the list, an Open Masterclass lands on Live.
      const isOpen = masterclasses.some((m) => m.id === id && m.status === "Open");
      const landing: Tab = isOpen ? "live" : "overview";
      go({ m: String(id), tab: to ?? landing, page: null, new: null });
    },
    startNew: () => go({ new: "1", m: null, page: "masterclasses" }),
    cancelNew: () => go({ new: null }),
    create(name: string, course: string) {
      const id = Math.max(0, ...masterclasses.map((m) => m.id)) + 1;
      setMasterclasses([{ ...draft, id, name, course, created: "Today" }, ...masterclasses]);
      go({ new: null, m: String(id), tab: "overview" });
    },
    openIt(id: number) {
      patch(id, { status: "Open", code: "T4MZ8Y" });
      go({ m: String(id), tab: "live", page: null });
    },
    close(id: number) {
      if (!window.confirm("Close Masterclass? Nobody can join and no more Sessions run.")) return;
      patch(id, { status: "Closed" });
      go({ tab: "results" });
    },
    start(id: number) {
      patch(id, { running: true });
      go({ m: String(id), tab: "live", page: null });
    },
    endSession(m: Masterclass) {
      const done = m.done + 1;
      if (done === WORKSHOPS.length) setJustClosed(m.id);
      patch(m.id, { running: false, done, status: done === WORKSHOPS.length ? "Closed" : m.status });
    },
  };
}
export type P = ReturnType<typeof usePrototype>;
