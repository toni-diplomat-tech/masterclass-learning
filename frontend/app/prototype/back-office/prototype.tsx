"use client";
// PROTOTYPE, throwaway (branch prototype/back-office). Never merge to main.
import { useEffect } from "react";
import { usePrototype } from "./model";
import { VariantA, VariantB, VariantC } from "./variants";
import s from "./prototype.module.scss";

const VARIANTS = { A: "Console", B: "Run sheet", C: "Top bar", D: "WINNER: A + B's run sheet in Live" } as const;
type Key = keyof typeof VARIANTS;
const KEYS: Key[] = ["A", "B", "C", "D"];
const ACCENTS = ["red", "amber", "blue"];
const IGNORE_KEYS_IN = "input, textarea, select, [contenteditable], [role=radiogroup]";

export function BackOfficePrototype() {
  const p = usePrototype();
  const key = KEYS.find((k) => k === p.variant) ?? "D";
  const cycle = (by: number) => p.go({ variant: KEYS[(KEYS.indexOf(key) + by + KEYS.length) % KEYS.length] ?? "A" });

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.closest(IGNORE_KEYS_IN)) return;
      if (event.key === "ArrowLeft") cycle(-1);
      if (event.key === "ArrowRight") cycle(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const running = p.masterclasses.find((m) => m.running);
  return (
    <div className={s.root} data-accent={p.accent}>
      {key === "A" && <VariantA p={p} />}
      {key === "D" && <VariantA p={p} runSheet />}
      {key === "B" && <VariantB p={p} />}
      {key === "C" && <VariantC p={p} />}
      {process.env.NODE_ENV !== "production" && (
        <div className={s.switcher}>
          <button type="button" onClick={() => cycle(-1)} aria-label="Previous variant">
            ←
          </button>
          <b>
            {key} ({VARIANTS[key]})
          </b>
          <button type="button" onClick={() => cycle(1)} aria-label="Next variant">
            →
          </button>
          {ACCENTS.map((accent) => (
            <button type="button" key={accent} data-swatch={accent} aria-pressed={p.accent === accent} aria-label={`${accent} accent`} onClick={() => p.go({ accent })} />
          ))}
          {running && (
            <button type="button" onClick={() => p.endSession(running)}>
              End Session
            </button>
          )}
        </div>
      )}
    </div>
  );
}
