"use client";
// PROTOTYPE, throwaway. Four layouts of the same Masterclass.
import type { ReactNode } from "react";
import { Answered, Bar, Board, Corner, Fit, Invitation, Offline, Options, Place, Ring } from "./pieces";
import { JOIN_CODE, JOIN_HOST, type Sim } from "./sim";
import s from "./projector.module.scss";

const NO_POINTS = "Nobody scored in this Session.";
const NO_TOTAL = "Nobody scored in this Masterclass.";
const inSession = (sim: Sim) => sim.scene === "question" || sim.scene === "reveal";

function QuestionBody({ sim, columns }: { sim: Sim; columns?: 1 | 2 }) {
  return (
    <Fit key={sim.textKey}>
      <h1 className={s.questionText}>{sim.question.text}</h1>
      <Options sim={sim} columns={columns} />
    </Fit>
  );
}

function Title({ sim, children }: { sim: Sim; children?: ReactNode }) {
  return (
    <p className={s.place}>
      <b>{sim.masterclass}</b>
      {children}
    </p>
  );
}

/** A. Side rail: join details and the leaderboard never leave the right edge. */
export function VariantA({ sim }: { sim: Sim }) {
  const closed = sim.scene === "closed";
  return (
    <main className={s.railLayout}>
      <div className={s.stage}>
        {inSession(sim) ? <Place sim={sim} /> : <Title sim={sim} />}
        {inSession(sim) && (
          <>
            <QuestionBody sim={sim} />
            <div className={s.inline}>
              <Ring sim={sim} />
              <Answered sim={sim} />
            </div>
          </>
        )}
        {(sim.scene === "join" || sim.scene === "invite") && <Invitation sim={sim} />}
        {sim.scene === "between" && (
          <div className={s.centre}>
            <h1>Next: {sim.nextWorkshop}</h1>
          </div>
        )}
        {closed && (
          <div className={s.centre}>
            <h1>Thank you</h1>
            <p className={s.muted}>Your Recap is on your phone.</p>
          </div>
        )}
      </div>
      <aside className={s.rail}>
        {!closed && <Corner />}
        <h2>{closed ? "Masterclass leaderboard" : "Session leaderboard"}</h2>
        <Board rows={closed ? sim.total : sim.scene === "join" ? [] : sim.session} limit={8} empty="No points yet." />
      </aside>
      <Offline sim={sim} />
    </main>
  );
}

/** B. One thing at a time, centred; the leaderboard takes the screen halfway through the reveal pause. */
export function VariantB({ sim }: { sim: Sim }) {
  const boardNow = sim.scene === "reveal" && sim.clock > 2.5;
  return (
    <main className={s.solo}>
      <header className={s.head}>
        {inSession(sim) ? <Place sim={sim} /> : <Title sim={sim} />}
        {sim.scene !== "closed" && <Corner />}
      </header>
      {inSession(sim) && !boardNow && (
        <>
          <div className={s.inline}>
            <Ring sim={sim} />
            <Answered sim={sim} />
          </div>
          <QuestionBody sim={sim} columns={2} />
        </>
      )}
      {(sim.scene === "join" || sim.scene === "invite") && <Invitation sim={sim} />}
      {(sim.scene === "between" || boardNow) && (
        <section className={s.boardFull}>
          <h1>Session leaderboard</h1>
          <Board rows={sim.session} limit={10} empty={NO_POINTS} />
        </section>
      )}
      {sim.scene === "closed" && (
        <section className={s.boardFull}>
          <h1>Masterclass leaderboard</h1>
          <ol className={s.everyone}>
            {sim.total.map((row) => (
              <li key={row.participantId}>
                <span className={s.rank}>{row.rank}</span>
                <span className={s.nickname}>{row.nickname}</span>
                <span className={s.points}>{row.points}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <Offline sim={sim} />
    </main>
  );
}

function LowerThird({ sim }: { sim: Sim }) {
  const cells: [string, string][] = sim.scene === "closed" ? [] : [[JOIN_HOST, JOIN_CODE]];
  if (sim.scene === "question") {
    cells.push(["Seconds", String(sim.countdown.seconds)], ["Answered", `${sim.answered} / ${sim.people}`]);
  } else if (sim.scene !== "join") {
    const rows = sim.scene === "closed" ? sim.total : sim.session;
    for (const row of rows.slice(0, 3)) cells.push([`${row.rank}. ${row.nickname}`, String(row.points)]);
  }
  return (
    <footer className={s.lower}>
      {cells.map(([label, value]) => (
        <p key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
        </p>
      ))}
    </footer>
  );
}

/** C. Broadcast: content on top, a lower third with the code, the progress and the leaders; boards turn pages. */
export function VariantC({ sim }: { sim: Sim }) {
  const rows = sim.scene === "closed" ? sim.total : sim.session;
  const pages = Math.max(1, Math.ceil(rows.length / 10));
  const page = Math.floor(sim.clock / 6) % pages;
  return (
    <main className={s.broadcast}>
      {sim.scene === "question" && <Bar value={sim.left} max={1} />}
      <div className={s.stage}>
        {inSession(sim) && <QuestionBody sim={sim} columns={2} />}
        {(sim.scene === "join" || sim.scene === "invite") && <Invitation sim={sim} />}
        {(sim.scene === "between" || sim.scene === "closed") && (
          <section className={s.boardFull}>
            <h1>
              {sim.scene === "closed" ? "Masterclass leaderboard" : "Session leaderboard"} {page + 1}/{pages}
            </h1>
            <Board rows={rows.slice(page * 10, page * 10 + 10)} limit={10} columns={2} empty={NO_POINTS} />
          </section>
        )}
      </div>
      <LowerThird sim={sim} />
      <Offline sim={sim} />
    </main>
  );
}

/** D. The verdict: a stage that never moves, and a side column that changes with the moment. */
export function VariantD({ sim }: { sim: Sim }) {
  const { scene } = sim;
  return (
    <main className={s.final}>
      <header className={s.head}>
        {inSession(sim) ? (
          <Place sim={sim} />
        ) : (
          <Title sim={sim}>
            <span>{sim.course}</span>
          </Title>
        )}
        {scene !== "closed" && <Corner />}
      </header>
      {inSession(sim) && <Running sim={sim} />}
      {scene === "join" && (
        <Invitation sim={sim}>
          <p className={s.next}>
            First up: <b>{sim.nextWorkshop}</b>
          </p>
        </Invitation>
      )}
      {scene === "invite" && (
        <div className={s.split}>
          <Invitation sim={sim} />
          <aside className={s.side}>
            <h2>Session leaderboard</h2>
            <p className={s.sideSub}>{sim.workshop}</p>
            <Board rows={sim.session} limit={5} more={false} empty={NO_POINTS} />
            {sim.people > 0 && <p className={s.outcome}>Your place is on your phone</p>}
          </aside>
        </div>
      )}
      {scene === "between" && (
        <section className={s.boardFull}>
          <div className={s.ends}>
            <h1>Session leaderboard</h1>
            <p className={s.next}>{sim.workshop}</p>
          </div>
          <Board rows={sim.session} limit={10} columns={2} more={false} empty={NO_POINTS} />
          <div className={s.ends}>
            <p className={s.next}>
              Next Workshop: <b>{sim.nextWorkshop}</b>
            </p>
            {sim.people > 10 && <p className={s.more}>and {sim.people - 10} more · your place is on your phone</p>}
          </div>
        </section>
      )}
      {scene === "closed" && <Final sim={sim} />}
      <Offline sim={sim} />
    </main>
  );
}

function Running({ sim }: { sim: Sim }) {
  return (
    <div className={s.split}>
      <QuestionBody sim={sim} />
      {sim.scene === "question" ? (
        <aside className={s.side} data-kind="clock">
          <Ring sim={sim} />
          <Answered sim={sim} />
        </aside>
      ) : (
        <aside className={s.side}>
          <h2>Session leaderboard</h2>
          <Board rows={sim.session} limit={5} more={false} empty={NO_POINTS} />
          <p className={s.outcome}>
            {sim.answered} answered · {sim.timedOut} Timed out
          </p>
        </aside>
      )}
    </div>
  );
}

function Final({ sim }: { sim: Sim }) {
  // Three big rows only when exactly three Participants hold ranks 1 to 3; ties that spill over get the plain board.
  const podium = sim.total.filter((row) => row.rank <= 3).length === 3 && sim.total.length > 3;
  return (
    <section className={s.boardFull}>
      <h1>Masterclass leaderboard</h1>
      {podium ? (
        <div className={s.podium}>
          <Board rows={sim.total.slice(0, 3)} limit={3} empty={NO_TOTAL} />
          <Board rows={sim.total.slice(3, 10)} limit={7} empty={NO_TOTAL} />
        </div>
      ) : (
        <Board rows={sim.total} limit={10} columns={2} more={false} empty={NO_TOTAL} />
      )}
      {sim.total.length > 0 && (
        <p className={s.more}>
          {sim.total.length > 10 ? `and ${sim.total.length - 10} more · your` : "Your"} place and your Recap are on your phone
        </p>
      )}
    </section>
  );
}
