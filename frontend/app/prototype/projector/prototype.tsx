"use client";
// PROTOTYPE, throwaway (branch prototype/projector-screen). Never merge to main.
import { useEffect } from "react";
import { Plain } from "./pieces";
import { SCENES, useSim, type Scene } from "./sim";
import { VariantA, VariantB, VariantC, VariantD } from "./variants";
import s from "./projector.module.scss";

const VARIANTS = {
  A: ["Side rail", VariantA],
  B: ["One thing at a time", VariantB],
  C: ["Broadcast", VariantC],
  D: ["WINNER: fixed stage, changing side", VariantD],
} as const;
const KEYS = ["A", "B", "C", "D"] as const;

export function ProjectorPrototype({ qrSvg }: { qrSvg: string }) {
  const sim = useSim(qrSvg);
  const key = KEYS.find((k) => k === sim.variant) ?? "D";
  const [name, Variant] = VARIANTS[key];
  const cycle = (by: number) => sim.go({ variant: KEYS[(KEYS.indexOf(key) + by + KEYS.length) % KEYS.length] ?? "D" });

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.closest("select, input")) return;
      if (event.key === "ArrowLeft") cycle(-1);
      if (event.key === "ArrowRight") cycle(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const pick = (label: string, param: string, value: string, options: string[]) => (
    <select aria-label={label} value={value} onChange={(event) => sim.go({ [param]: event.target.value })}>
      {options.map((option) => (
        <option key={option} value={option}>
          {label}: {option}
        </option>
      ))}
    </select>
  );

  return (
    <div className={s.root} data-surface="projector">
      {sim.scene === "draft" || sim.scene === "loading" ? <Plain sim={sim} /> : <Variant sim={sim} />}
      {process.env.NODE_ENV !== "production" && sim.showBar && (
        <div className={s.protoBar}>
          <button type="button" onClick={() => cycle(-1)} aria-label="Previous variant">
            ←
          </button>
          <b>
            {key} ({name})
          </b>
          <button type="button" onClick={() => cycle(1)} aria-label="Next variant">
            →
          </button>
          <select aria-label="Scene" value={sim.scene} onChange={(event) => sim.go({ scene: event.target.value, play: null })}>
            {(Object.keys(SCENES) as Scene[]).map((scene) => (
              <option key={scene} value={scene}>
                {SCENES[scene]}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => sim.go(sim.playing ? { play: null } : { play: "1", scene: "join" })}>
            {sim.playing ? "Stop" : "Play through"}
          </button>
          <details>
            <summary>More</summary>
            {pick("Text", "text", sim.textKey, ["normal", "two", "long", "max"])}
            {pick("People", "people", String(sim.people), ["0", "1", "6", "24", "60"])}
            <button type="button" onClick={() => sim.go({ offline: sim.offline ? null : "1" })}>
              {sim.offline ? "Reconnect" : "Disconnect"}
            </button>
            <button type="button" onClick={() => sim.go({ ties: sim.ties ? null : "1" })}>
              {sim.ties ? "No ties" : "Ties"}
            </button>
            {(["dark", "light"] as const).map((theme) => (
              <button key={theme} type="button" onClick={() => document.documentElement.setAttribute("data-theme", theme)}>
                {theme}
              </button>
            ))}
            <button type="button" onClick={() => sim.go({ bar: "0" })}>
              Hide bar
            </button>
          </details>
        </div>
      )}
    </div>
  );
}
