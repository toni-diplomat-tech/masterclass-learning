"use client";
// PROTOTYPE, throwaway. A, B and C disagree about where the controls, the running Question and the mix live.
import { useState } from "react";
import { Btn } from "../back-office/parts";
import { CloseButton, Grid, InvitationSwitch, Legend, MixForm, nextTitle, ProjectorButton, sessionTitle, Sheet, SortPick, StatTiles, Strips, Timer } from "./pieces";
import { OPTIONS, type Sim } from "./sim";
import s from "./control.module.scss";

const GridHead = ({ sim }: { sim: Sim }) => (
  <div className={s.gridHead}>
    <h2>{sessionTitle(sim)}</h2>
    <SortPick sim={sim} />
  </div>
);

const GridOrStrips = ({ sim }: { sim: Sim }) => (
  <>
    <div className={s.wideOnly}>
      <Grid sim={sim} />
    </div>
    <div className={s.narrowOnly}>
      <Strips sim={sim} />
    </div>
  </>
);

// ---- A: Control column ----
// Everything the Host does is in the run sheet column; the mix unfolds inside the Next Workshop's row. The running
// Question is a slim strip. Phone: one long page, the column first, the grid scrolls sideways.
export function ControlColumn({ sim }: { sim: Sim }) {
  const [mixing, setMixing] = useState(false);
  return (
    <div className={s.split}>
      <aside className={s.column}>
        <Sheet
          sim={sim}
          slot={
            mixing ? (
              <div className={s.unfold}>
                <MixForm sim={sim} onCancel={() => setMixing(false)} />
              </div>
            ) : (
              <Btn kind="primary" disabled={!sim.connected} onClick={() => setMixing(true)}>
                Start
              </Btn>
            )
          }
        />
        {sim.phase !== "closed" && <InvitationSwitch sim={sim} />}
      </aside>
      <div className={s.body}>
        {sim.running && (
          <div className={s.questionStrip}>
            <Timer sim={sim} />
            <div>
              <small>
                Question {sim.q + 1} of {sim.session?.total} · {sim.difficulty}
              </small>
              <b>{sim.text}</b>
            </div>
          </div>
        )}
        <StatTiles sim={sim} />
        <GridHead sim={sim} />
        <Grid sim={sim} />
        <Legend />
      </div>
    </div>
  );
}

// ---- B: Control deck ----
// A bar fixed to the bottom holds every control and the running Question's progress, always in thumb reach. The mix
// opens above it. The run sheet only informs (and is left out on phones); Participants are strips on phones.
export function ControlDeck({ sim, closeInHeader = false }: { sim: Sim; closeInHeader?: boolean }) {
  const [mixing, setMixing] = useState(false);
  const { tiles } = sim;
  return (
    <>
      <div className={s.split}>
        <aside className={`${s.column} ${s.hideNarrow}`}>
          <Sheet sim={sim} />
        </aside>
        <div className={s.body}>
          <StatTiles sim={sim} />
          <GridHead sim={sim} />
          <GridOrStrips sim={sim} />
          <Legend />
        </div>
      </div>
      {sim.phase !== "closed" && (
        <section className={s.deck} aria-label="Controls">
          {mixing && sim.next !== null && (
            <div className={s.deckMix}>
              <MixForm sim={sim} big onCancel={() => setMixing(false)} />
            </div>
          )}
          <div className={s.deckNow}>
            {sim.running && <Timer sim={sim} />}
            <div>
              <small>{sim.running ? `Question ${sim.q + 1} of ${sim.session?.total} · ${tiles.answered}/${tiles.of} answered` : "Next Workshop"}</small>
              <b>{sim.running ? sim.text : nextTitle(sim)}</b>
            </div>
            {!sim.running && !mixing && (
              <Btn kind="primary" icon="play" disabled={!sim.connected} onClick={() => setMixing(true)}>
                Start Session
              </Btn>
            )}
          </div>
          <div className={s.deckTools}>
            <InvitationSwitch sim={sim} compact />
            <ProjectorButton iconOnly />
            {!closeInHeader && <CloseButton sim={sim} />}
          </div>
        </section>
      )}
    </>
  );
}

// ---- C: Stage ----
// What happens now is the biggest thing: the running Question with its options, or the mix for the Next Workshop,
// ready to start in one press. Phone: Now | Participants | Workshops, one at a time.
const VIEWS = ["Now", "Participants", "Workshops"];

export function Stage({ sim }: { sim: Sim }) {
  const [view, setView] = useState("Now");
  return (
    <>
      <nav className={s.views} aria-label="Live">
        {VIEWS.map((name) => (
          <button key={name} type="button" aria-current={view === name ? "page" : undefined} onClick={() => setView(name)}>
            {name}
          </button>
        ))}
      </nav>
      <div className={s.split}>
        <aside className={`${s.column} ${view === "Workshops" ? "" : s.hideNarrow}`}>
          <Sheet sim={sim} />
        </aside>
        <div className={`${s.body} ${view === "Workshops" ? s.hideNarrow : ""}`}>
          <div className={`${s.part} ${view === "Now" ? "" : s.hideNarrow}`}>
            {sim.phase !== "closed" && <StageCard sim={sim} />}
            <StatTiles sim={sim} />
          </div>
          <div className={`${s.part} ${view === "Participants" ? "" : s.hideNarrow}`}>
            <GridHead sim={sim} />
            <GridOrStrips sim={sim} />
            <Legend />
          </div>
        </div>
      </div>
    </>
  );
}

const StageCard = ({ sim }: { sim: Sim }) => (
  <section className={s.stage}>
    {sim.running && <Timer sim={sim} size={112} />}
    <div className={s.stageText}>
      {sim.running ? (
        <>
          <small>
            Question {sim.q + 1} of {sim.session?.total} · {sim.difficulty}
          </small>
          <h2>{sim.text}</h2>
          <ol>
            {OPTIONS.map((option, i) => (
              <li key={option} data-correct={sim.phase === "reveal" && i === 0}>
                {option}
              </li>
            ))}
          </ol>
        </>
      ) : (
        <>
          <small>Next Workshop</small>
          <h2>{nextTitle(sim)}</h2>
          <MixForm key={sim.next} sim={sim} big />
        </>
      )}
    </div>
    <footer>
      <InvitationSwitch sim={sim} />
    </footer>
  </section>
);
