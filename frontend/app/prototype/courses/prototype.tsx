"use client";
// PROTOTYPE, throwaway (branch prototype/courses-and-login). Never merge to main.
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { usePrototype } from "../back-office/model";
import { VariantA as Shell } from "../back-office/variants";
import o from "../back-office/prototype.module.scss";
import { coursesFor, DATA, FILES, type DataKey, type FileKey } from "./data";
import type { Step } from "./import";
import { VariantA, VariantB, VariantC, VariantD, type V } from "./variants";
import s from "./courses.module.scss";

const VARIANTS = { A: "Table, page, drawer", B: "Everything stacked", C: "Side by side", D: "WINNER: A, refined" } as const;
const KEYS = ["A", "B", "C", "D"] as const;
const COMPONENTS = { A: VariantA, B: VariantB, C: VariantC, D: VariantD };
const STEPS: Step[] = ["choose", "check", "busy", "result"];
const DATA_KEYS: DataKey[] = ["two", "one", "long", "empty", "loading", "error"];
const FILE_KEYS: FileKey[] = ["update", "same", "fresh", "twin", "one", "many", "json", "type", "size", "down"];
const pick = <K extends string>(all: readonly K[], wanted: string | null, fallback: K): K => all.find((k) => k === wanted) ?? fallback;

export function CoursesPrototype() {
  const p = usePrototype("courses");
  const params = useSearchParams();
  const [imported, setImported] = useState(false);
  const key = pick(KEYS, p.variant, "D");
  const data = pick(DATA_KEYS, params.get("data"), "two");
  const file = pick(FILE_KEYS, params.get("file"), "update");
  const step = pick(STEPS, params.get("step"), "choose");
  const cycle = (by: number) => p.go({ variant: KEYS[(KEYS.indexOf(key) + by + KEYS.length) % KEYS.length] ?? "A" });

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [role=radiogroup], [role=dialog]")) return;
      if (event.key === "ArrowLeft") cycle(-1);
      if (event.key === "ArrowRight") cycle(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const courses = coursesFor(data, imported);
  const v: V = {
    courses,
    state: data === "loading" || data === "error" ? data : "ready",
    current: courses.find((c) => String(c.id) === params.get("course")),
    importing: params.get("import") === "1",
    file,
    step,
    show: (id) => p.go({ course: id === null ? null : String(id), import: null, step: null }),
    startImport: () => p.go({ import: "1", step: null }),
    closeImport: () => p.go({ import: null, step: null }),
    retry: () => p.go({ data: "two" }),
    onDone: (outcome) => setImported(imported || outcome.courseId === 4),
  };
  const Variant = COMPONENTS[key];

  return (
    <div className={`${o.root} ${s.root}`} data-accent="red">
      <Shell p={p} runSheet courses={<Variant key={`${file} ${key}`} v={v} />} />
      {process.env.NODE_ENV !== "production" && (
        <div className={s.protoBar}>
          <button type="button" onClick={() => cycle(-1)} aria-label="Previous variant">
            ←
          </button>
          <b>
            {key} ({VARIANTS[key]})
          </b>
          <button type="button" onClick={() => cycle(1)} aria-label="Next variant">
            →
          </button>
          <select aria-label="Courses scenario" value={data} onChange={(event) => p.go({ data: event.target.value, course: null })}>
            {DATA_KEYS.map((k) => (
              <option key={k} value={k}>
                {DATA[k]}
              </option>
            ))}
          </select>
          <select aria-label="Import file scenario" value={file} onChange={(event) => p.go({ file: event.target.value, step: null })}>
            {FILE_KEYS.map((k) => (
              <option key={k} value={k}>
                File: {FILES[k]}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
