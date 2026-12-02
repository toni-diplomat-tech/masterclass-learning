"use client";
// PROTOTYPE, throwaway. Parts the variants share; each variant owns its layout.
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { optionLetter } from "@/components/option-tile";
import { JOIN_CODE, JOIN_HOST, type Row, type Sim } from "./sim";
import s from "./projector.module.scss";

/** The largest of the text steps (data-fit 0…5) at which the content fits its box; the last one also cuts lines. */
export function Fit({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const fit = () => {
      for (let step = 0; step <= 5; step++) {
        box.setAttribute("data-fit", String(step));
        if (box.scrollHeight <= box.clientHeight + 1) break;
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={s.fit}>
      {children}
    </div>
  );
}

/** The corner Join code: there the whole time the Masterclass is Open. */
export function Corner() {
  return (
    <p className={s.corner}>
      <span>
        Join at <b>{JOIN_HOST}</b>
      </span>
      <strong>{JOIN_CODE}</strong>
    </p>
  );
}

export function Invitation({ sim, children }: { sim: Sim; children?: ReactNode }) {
  return (
    <section className={s.invitation} aria-label="Join invitation">
      <div className={s.inviteText}>
        <p className={s.joinAt}>
          Scan, or go to <b>{JOIN_HOST}</b> and enter
        </p>
        <p className={s.joinCode}>{JOIN_CODE}</p>
        <p className={s.joined}>
          <b>{sim.people}</b> {sim.people === 1 ? "Participant" : "Participants"} joined
        </p>
        {children}
      </div>
      <div className={s.qr} role="img" aria-label="QR code to join" dangerouslySetInnerHTML={{ __html: sim.qrSvg }} />
    </section>
  );
}

export function Ring({ sim }: { sim: Sim }) {
  const r = 46;
  const length = 2 * Math.PI * r;
  return (
    <div className={s.ring} data-phase={sim.countdown.phase} role="timer">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} />
        <circle cx="50" cy="50" r={r} strokeDasharray={length} strokeDashoffset={length * (1 - sim.left)} transform="rotate(-90 50 50)" />
      </svg>
      <span>{sim.countdown.seconds}</span>
    </div>
  );
}

export function Bar({ value, max, tone }: { value: number; max: number; tone?: "correct" }) {
  return (
    <svg className={s.bar} data-tone={tone} viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true">
      <rect width="100" height="1" />
      <rect width={max ? (100 * value) / max : 0} height="1" />
    </svg>
  );
}

export function Answered({ sim }: { sim: Sim }) {
  return (
    <div className={s.answered}>
      <p>
        <b>{sim.answered}</b> of {sim.people} answered
      </p>
      <Bar value={sim.answered} max={sim.people} />
    </div>
  );
}

export function Options({ sim, columns = 1 }: { sim: Sim; columns?: 1 | 2 }) {
  const revealed = sim.scene === "reveal";
  return (
    <ol className={s.options} data-columns={columns}>
      {sim.question.options.map((option) => (
        <li key={option.position} data-state={revealed ? (option.correct ? "correct" : "other") : "idle"}>
          <span className={s.letter} aria-hidden="true">
            {revealed && option.correct ? "✓" : optionLetter(option.position)}
          </span>
          <span className={s.optionText}>{option.text}</span>
          {/* Reserved while running, so nothing moves at the Question Reveal. */}
          <span className={s.optionCount}>{revealed ? option.answers : ""}</span>
          {revealed && <Bar value={option.answers} max={sim.people} tone={option.correct ? "correct" : undefined} />}
        </li>
      ))}
    </ol>
  );
}

export function Place({ sim }: { sim: Sim }) {
  return (
    <p className={s.place}>
      <b>{sim.workshop}</b>
      <span>
        Question {sim.question.number} of {sim.question.of}
      </span>
      <span>{sim.question.difficulty}</span>
    </p>
  );
}

type BoardProps = { rows: Row[]; limit: number; columns?: 1 | 2; more?: boolean; empty: string };

export function Board({ rows, limit, columns = 1, more = true, empty }: BoardProps) {
  const shown = rows.slice(0, limit);
  if (shown.length === 0) return <p className={s.muted}>{empty}</p>;
  return (
    <>
      <ol className={s.board} data-columns={columns}>
        {shown.map((row) => (
          <li key={row.participantId} data-rank={row.rank}>
            <span className={s.rank}>{row.rank}</span>
            <span className={s.nickname}>{row.nickname}</span>
            <span className={s.points}>{row.points}</span>
          </li>
        ))}
      </ol>
      {more && rows.length > shown.length && <p className={s.more}>and {rows.length - shown.length} more · your place is on your phone</p>}
    </>
  );
}

export function Offline({ sim }: { sim: Sim }) {
  return (
    <div className={s.offline} role="status">
      {sim.offline && <p>Reconnecting to live updates…</p>}
    </div>
  );
}

/** Loading and Draft: a plain centred message, the same in every variant. */
export function Plain({ sim }: { sim: Sim }) {
  return (
    <main className={s.plain}>
      <p className={s.mark}>
        &gt;masterclass.quiz<i>▌</i>
      </p>
      {sim.scene === "draft" ? (
        <>
          <h1>Not open yet</h1>
          <p>{sim.masterclass}</p>
          <p className={s.muted}>Reload this screen once the Masterclass is open.</p>
        </>
      ) : (
        <p className={s.dots} role="status">
          <span className={s.srOnly}>Loading…</span>
          <i />
          <i />
          <i />
        </p>
      )}
    </main>
  );
}
