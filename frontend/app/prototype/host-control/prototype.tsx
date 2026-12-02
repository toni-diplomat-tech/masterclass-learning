"use client";
// PROTOTYPE, throwaway (branch prototype/host-control-screen). Never merge to main.
import { useEffect } from "react";
import { usePrototype } from "../back-office/model";
import { VariantA as Shell } from "../back-office/variants";
import o from "../back-office/prototype.module.scss";
import { CloseButton, Notices, ProjectorButton } from "./pieces";
import { useSim } from "./sim";
import { ControlColumn, ControlDeck, Stage } from "./variants";
import s from "./control.module.scss";

const VARIANTS = { A: "Control column", B: "Control deck", C: "Stage", D: "WINNER: A, B on phones" } as const;
const KEYS = ["A", "B", "C", "D"] as const;

export function HostControlPrototype() {
  const p = usePrototype();
  const live = p.current && (p.current.status === "Open" || p.justClosed === p.current.id) ? p.current : null;
  const sim = useSim(p, live);
  const key = KEYS.find((k) => k === p.variant) ?? "D";
  const cycle = (by: number) => p.go({ variant: KEYS[(KEYS.indexOf(key) + by + KEYS.length) % KEYS.length] ?? "A" });

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, dialog, [role=radiogroup]")) return;
      if (event.key === "ArrowLeft") cycle(-1);
      if (event.key === "ArrowRight") cycle(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const { scenario } = sim;
  const actions =
    key !== "B" && sim.phase !== "closed" ? (
      <>
        {key === "D" ? (
          <span className={s.wideOnly}>
            <ProjectorButton />
          </span>
        ) : (
          <ProjectorButton />
        )}
        <CloseButton sim={sim} />
      </>
    ) : null;

  return (
    <div className={o.root} data-accent="red">
      <Shell
        p={p}
        actions={actions}
        live={
          live && (
            <>
              <Notices sim={sim} toResults={() => p.show(live.id, "results")} />
              {key === "A" && <ControlColumn key={live.done} sim={sim} />}
              {key === "B" && <ControlDeck key={live.done} sim={sim} />}
              {key === "D" && (
                <>
                  <div className={s.wideOnly}>
                    <ControlColumn key={live.done} sim={sim} />
                  </div>
                  <div className={s.narrowContents}>
                    <ControlDeck key={live.done} sim={sim} closeInHeader />
                  </div>
                </>
              )}
              {key === "C" && <Stage sim={sim} />}
            </>
          )
        }
      />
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
          <details>
            <summary>Scenarios</summary>
            {sim.running ? (
              <>
                <button type="button" onClick={scenario.pause}>
                  {sim.paused ? "Play" : "Pause"}
                </button>
                <button type="button" onClick={scenario.skip}>
                  Skip ahead
                </button>
                <button type="button" onClick={scenario.toEnd}>
                  End Session
                </button>
                <button type="button" onClick={scenario.stall}>
                  Session stalls
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={scenario.before}>
                  Before first Session
                </button>
                <button type="button" onClick={scenario.lastWorkshop}>
                  Last Workshop
                </button>
              </>
            )}
            <button type="button" onClick={scenario.connection}>
              {sim.connected ? "Disconnect" : "Reconnect"}
            </button>
            <button type="button" onClick={scenario.size}>
              {live?.participants ?? 0} people (24/60/6)
            </button>
          </details>
        </div>
      )}
    </div>
  );
}
