"use client";
// PROTOTYPE, throwaway. Pieces the variants share (grid, tiles, switch, mix fields); the layouts are their own.
import { useRef, useState, type ReactNode } from "react";
import { STEP_LABEL, steps, WORKSHOPS } from "../back-office/model";
import { Btn } from "../back-office/parts";
import { StepMark } from "../back-office/variants";
import o from "../back-office/prototype.module.scss";
import { AVAILABLE, LIMIT, totalOf, type Cell, type Mix, type Person, type Sim } from "./sim";
import s from "./control.module.scss";

const MARK: Record<Cell, string> = { correct: "✓", wrong: "✗", timeout: "–", answered: "●", waiting: "·", empty: "", joinedLater: "↷" };
const LABEL: Record<Cell, string> = {
  correct: "Correct",
  wrong: "Incorrect",
  timeout: "Timed out",
  answered: "Answered",
  waiting: "Waiting for an Answer",
  empty: "Not asked yet",
  joinedLater: "Joined later",
};
const LEVELS = [
  { key: "easy", label: "Easy" },
  { key: "medium", label: "Medium" },
  { key: "hard", label: "Hard" },
] as const;

export const CellMark = ({ state }: { state: Cell }) => (
  <span className={s.cell} data-state={state} title={LABEL[state]} aria-label={LABEL[state]} role="img">
    {MARK[state]}
  </span>
);

export function Trend({ x }: { x: Person }) {
  if (x.accuracy === null) return <span className={s.muted}>–</span>;
  if (x.previous === null) {
    return (
      <span className={s.trend}>
        {x.accuracy}% <i>–</i>
      </span>
    );
  }
  const by = Math.sign(x.accuracy - x.previous);
  const way = { "1": "up", "0": "flat", "-1": "down" }[String(by)];
  return (
    <span className={s.trend} data-way={way} title={`Previous Session ${x.previous}%`}>
      <small>{x.previous}% →</small> {x.accuracy}% <i>{{ up: "↑", flat: "=", down: "↓" }[way ?? "flat"]}</i>
    </span>
  );
}

export function Presence({ x, sim }: { x: Person; sim: Sim }) {
  if (sim.phase === "closed") return null;
  const label = x.connected ? "Connected" : "Offline";
  return <i className={s.presence} data-on={x.connected} role="img" aria-label={label} title={label} />;
}

export const SortPick = ({ sim }: { sim: Sim }) => (
  <span className={s.sort} role="group" aria-label="Sort Participants">
    <button type="button" aria-pressed={sim.sort === "joined"} onClick={() => sim.setSort("joined")}>
      Join order
    </button>
    <button type="button" aria-pressed={sim.sort === "points"} onClick={() => sim.setSort("points")}>
      Points
    </button>
  </span>
);

export const Legend = () => (
  <p className={s.legend}>
    {(["waiting", "answered", "correct", "wrong", "timeout", "joinedLater"] as const).map((state) => (
      <span key={state}>
        <CellMark state={state} />
        {LABEL[state]}
      </span>
    ))}
  </p>
);

/** The decided Participant × Question grid: header row and Nickname column stay in place. */
export function Grid({ sim }: { sim: Sim }) {
  const total = sim.session?.total ?? 0;
  return (
    <div className={s.gridScroll}>
      <table className={s.grid}>
        <thead>
          <tr>
            <th>Participant</th>
            {Array.from({ length: total }, (_, i) => (
              <th key={i} data-now={sim.running && i === sim.q}>
                {i + 1}
              </th>
            ))}
            {total > 0 && <th className={s.num}>Points</th>}
            {total > 0 && <th className={s.num}>Accuracy</th>}
          </tr>
        </thead>
        <tbody>
          {sim.participants.map((x) => (
            <tr key={x.row}>
              <th>
                <Presence x={x} sim={sim} />
                {x.nickname}
              </th>
              {x.cells.map((state, i) => (
                <td key={i} data-now={sim.running && i === sim.q}>
                  <CellMark state={state} />
                </td>
              ))}
              {total > 0 && <td className={s.num}>{x.points}</td>}
              {total > 0 && (
                <td className={s.num}>
                  <Trend x={x} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Phone alternative: no sideways scrolling, each Participant's Questions as a strip under the Nickname. */
export const Strips = ({ sim }: { sim: Sim }) => (
  <ul className={s.strips}>
    {sim.participants.map((x) => (
      <li key={x.row}>
        <span>
          <Presence x={x} sim={sim} />
          <b>{x.nickname}</b>
          <Trend x={x} />
        </span>
        {x.cells.length > 0 && (
          <span className={s.strip}>
            {x.cells.map((state, i) => (
              <CellMark key={i} state={state} />
            ))}
          </span>
        )}
      </li>
    ))}
  </ul>
);

const Stat = ({ label, value, hint, at, of }: { label: string; value: string; hint?: string; at: number; of: number }) => (
  <div>
    <span>{label}</span>
    <b>{value}</b>
    <meter value={at} max={of || 1} aria-hidden />
    {hint && <small>{hint}</small>}
  </div>
);

export function StatTiles({ sim }: { sim: Sim }) {
  const { tiles, running } = sim;
  const people = sim.participants.length;
  return (
    <div className={s.tiles}>
      <Stat label="Connected" value={sim.phase === "closed" ? "–" : `${tiles.connected} / ${people}`} at={sim.phase === "closed" ? 0 : tiles.connected} of={people} />
      <Stat label="Answered" value={running ? `${tiles.answered} / ${tiles.of}` : "–"} at={running ? tiles.answered : 0} of={tiles.of} />
      <Stat
        label="Accuracy"
        value={tiles.accuracy === null ? "–" : `${tiles.accuracy}%`}
        hint={tiles.count ? `${tiles.correct} Correct of ${tiles.count}` : undefined}
        at={tiles.accuracy ?? 0}
        of={100}
      />
    </div>
  );
}

export function InvitationSwitch({ sim, compact = false }: { sim: Sim; compact?: boolean }) {
  const { invitation } = sim;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={invitation.shown}
      aria-label="Join invitation"
      className={s.switch}
      disabled={invitation.locked}
      title={invitation.why}
      onClick={invitation.toggle}
    >
      <i />
      <span>
        <b>Join invitation</b>
        {!compact && <small>{invitation.why}</small>}
      </span>
    </button>
  );
}

export const ProjectorButton = ({ iconOnly = false }: { iconOnly?: boolean }) => (
  <Btn icon="screen" title="Open the Projector screen in its own window" onClick={() => window.open("about:blank", "projector-4", "popup,width=960,height=540")}>
    {iconOnly ? undefined : "Projector screen"}
  </Btn>
);

export function CloseButton({ sim }: { sim: Sim }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Btn kind="danger" disabled={sim.running || !sim.connected} title={sim.running ? "Not while a Session runs" : undefined} onClick={() => dialog.current?.showModal()}>
        Close Masterclass
      </Btn>
      <dialog ref={dialog} className={s.dialog}>
        <h2>Close the Masterclass?</h2>
        <p>Nobody can join and no more Sessions run; Workshops whose Session hasn&apos;t run show as Not attended in every Recap.</p>
        <div className={o.row}>
          <Btn onClick={() => dialog.current?.close()}>Cancel</Btn>
          <Btn
            kind="danger"
            onClick={() => {
              dialog.current?.close();
              sim.close();
            }}
          >
            Close Masterclass
          </Btn>
        </div>
      </dialog>
    </>
  );
}

function mixProblem(total: number, available: number): string | null {
  if (total === 0) return "Ask for at least one Question.";
  return total > available ? `The Workshop has only ${available} Questions.` : null;
}

/** The Difficulty mix with steppers, prefilled with the last mix used. `big` is for the stage and the deck. */
export function MixForm({ sim, big = false, onCancel }: { sim: Sim; big?: boolean; onCancel?: () => void }) {
  const [mix, setMix] = useState<Mix>(sim.lastMix);
  const total = totalOf(mix);
  const problem = mixProblem(total, totalOf(AVAILABLE));
  const filled = LEVELS.some(({ key }) => mix[key] > AVAILABLE[key]);
  return (
    <form
      className={s.mix}
      data-big={big}
      onSubmit={(event) => {
        event.preventDefault();
        if (!problem) sim.start(mix);
      }}
    >
      <div className={s.mixRows}>
        {LEVELS.map(({ key, label }) => (
          <div key={key} className={s.mixRow}>
            <span>
              <b>{label}</b>
              <small>of {AVAILABLE[key]}</small>
            </span>
            <button type="button" aria-label={`Fewer ${label}`} disabled={mix[key] === 0} onClick={() => setMix({ ...mix, [key]: mix[key] - 1 })}>
              −
            </button>
            <output>{mix[key]}</output>
            <button type="button" aria-label={`More ${label}`} disabled={total >= totalOf(AVAILABLE)} onClick={() => setMix({ ...mix, [key]: mix[key] + 1 })}>
              +
            </button>
          </div>
        ))}
      </div>
      {problem && <small>{problem}</small>}
      {!problem && filled && <small>A Difficulty with too few Questions is filled from the others.</small>}
      <div className={o.row}>
        <Btn kind="primary" icon="play" submit disabled={problem !== null || !sim.connected}>
          Start Session · {total}
        </Btn>
        {onCancel && (
          <Btn kind="ghost" onClick={onCancel}>
            Cancel
          </Btn>
        )}
      </div>
    </form>
  );
}

/** The run sheet. `slot` renders inside the Next Workshop's row (A: Start and the mix; elsewhere nothing). */
export function Sheet({ sim, slot }: { sim: Sim; slot?: ReactNode }) {
  if (!sim.m) return null;
  return (
    <ol className={s.sheet}>
      {steps(sim.m).map((w) => (
        <li key={w.number} data-step={w.step}>
          <StepMark step={w.step} number={w.number} />
          <span className={o.runText}>
            <b>{w.title}</b>
            <small>
              {w.step === "running" ? `Question ${sim.q + 1} of ${sim.session?.total}` : STEP_LABEL[w.step]}
              {w.accuracy !== null && ` · ${w.accuracy}%`}
            </small>
          </span>
          {w.step === "running" && <i className={o.liveDot} />}
          {w.step === "next" && slot}
        </li>
      ))}
    </ol>
  );
}

export function Timer({ sim, size = 44 }: { sim: Sim; size?: number }) {
  const around = 2 * Math.PI * 24;
  const asking = sim.phase === "question";
  return (
    <span className={s.timer} data-hurry={asking && sim.seconds <= 4} data-big={size > 80}>
      <svg width={size} height={size} viewBox="0 0 56 56" aria-hidden>
        <circle cx="28" cy="28" r="24" />
        {asking && sim.seconds > 0 && (
          <circle cx="28" cy="28" r="24" strokeDasharray={`${(sim.seconds / LIMIT) * around} ${around}`} transform="rotate(-90 28 28)" />
        )}
      </svg>
      <b>{asking ? sim.seconds : "✓"}</b>
    </span>
  );
}

export function Notices({ sim, toResults }: { sim: Sim; toResults: () => void }) {
  return (
    <>
      {!sim.connected && (
        <div className={s.notice} role="status">
          <span>Reconnecting… the Session carries on without this screen.</span>
        </div>
      )}
      {sim.phase === "closed" && (
        <div className={s.notice} role="status">
          <span>Masterclass Closed. This is how the last Session ended.</span>
          <Btn kind="primary" icon="bars" onClick={toResults}>
            See Results
          </Btn>
        </div>
      )}
      {/* Only when the server has gone quiet past the deadline. */}
      {sim.overdue && (
        <div className={s.notice} role="alert">
          <span>The Question Reveal is late. The Session may have stopped.</span>
          <Btn onClick={sim.resume}>Resume</Btn>
        </div>
      )}
    </>
  );
}

export const nextTitle = (sim: Sim) => (sim.next === null ? "" : `${sim.next + 1}. ${WORKSHOPS[sim.next]}`);
export const sessionTitle = (sim: Sim) => (sim.session ? `${sim.session.workshop + 1}. ${WORKSHOPS[sim.session.workshop]}` : "Participants");
