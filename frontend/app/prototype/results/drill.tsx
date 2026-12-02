"use client";
// PROTOTYPE, throwaway. The drill-downs. Participant: rows (B: cards). Session: A bars + grid + Lessons, B one matrix,
// C master-detail, D is A with strips below lg.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { Cell } from "../host-control/sim";
import { total, type Data, type Participant, type Question, type Workshop } from "./data";
import { AnswerCell, AnswerLegend, attended, Difficulty, Empty, HeatCell, Hidden, Icon, LessonLink, Meter, OutcomeBar, pct, Tile, title, useLinks, WORD } from "./pieces";
import s from "./results.module.scss";

const points = (n: number) => n.toLocaleString("en");

// ---- Participant ----

const ParticipantTiles = ({ d, x }: { d: Data; x: Participant }) => {
  const been = x.mine.filter((m) => m.could > 0).length;
  return (
    <div className={s.tiles}>
      <Tile label="Points" value={points(x.points)} />
      <Tile label="Masterclass rank" value={`${x.rank} of ${d.participants.length}`} />
      <Tile label="Accuracy" value={pct(x.accuracy)} hint={`${x.tally.correct} of ${total(x.tally)}`} meter={[x.accuracy ?? 0, 100]} />
      <Tile label="Sessions attended" value={`${been} / ${d.ended.length}`} meter={[been, d.ended.length]} />
    </div>
  );
};

const Marks = ({ w, cells }: { w: Workshop; cells: Cell[] }) => {
  const links = useLinks();
  return (
    <ol className={s.marks}>
      {cells.map((state, q) => (
        <li key={q}>
          <Link href={links.question(w.number, q + 1)} title={`Question ${q + 1}: ${WORD[state]}`}>
            <Hidden>Question {q + 1}: </Hidden>
            <AnswerCell state={state} />
          </Link>
        </li>
      ))}
    </ol>
  );
};

const WHY = { running: "Session running", todo: "Not run yet", missed: "Not attended: its Session did not run", ended: "Not attended" };

function WorkRow({ m }: { m: Participant["mine"][number] }) {
  const links = useLinks();
  const w = m.workshop;
  const here = m.could > 0;
  return (
    <li data-off={!here}>
      <span className={s.workTitle}>
        {w.state === "ended" ? <Link href={links.session(w.number)}>{title(w)}</Link> : title(w)}
        <small>{here ? `${points(m.points)} Points · rank ${m.rank} of ${w.attending.length}` : WHY[w.state]}</small>
      </span>
      {here && (
        <>
          <HeatCell accuracy={m.accuracy} perfect={m.perfect} partOf={m.could < w.questions.length ? { could: m.could, of: w.questions.length } : undefined} />
          <Marks w={w} cells={m.cells} />
        </>
      )}
    </li>
  );
}

export const ParticipantPage = ({ d, x, cards }: { d: Data; x: Participant; cards: boolean }) => (
  <>
    <ParticipantTiles d={d} x={x} />
    <section className={s.part}>
      <h2>Workshops</h2>
      <ul className={cards ? s.workCards : s.workRows}>
        {x.mine.map((m) => (
          <WorkRow key={m.workshop.number} m={m} />
        ))}
      </ul>
      <AnswerLegend />
    </section>
  </>
);

// ---- Session ----

const SessionTiles = ({ w }: { w: Workshop }) => (
  <div className={s.tilesThree}>
    <Tile label="Accuracy" value={pct(w.accuracy)} hint={w.accuracy === null ? undefined : `${w.tally.correct} of ${total(w.tally)}`} meter={[w.accuracy ?? 0, 100]} />
    <Tile label="Attended" value={attended(w)} meter={[w.attending.length, w.people.length]} />
    <Tile label="Perfect score" value={w.perfect} />
  </div>
);

const QuestionRows = ({ w, at }: { w: Workshop; at?: number }) => {
  const links = useLinks();
  return (
    <ol className={s.questions}>
      {w.questions.map((q) => (
        <li key={q.number} aria-current={at === q.number ? "true" : undefined}>
          <em>{q.number}</em>
          <span className={s.questionText}>
            <Link href={links.question(w.number, q.number)} className={s.cover}>
              <span>{q.text}</span>
            </Link>
            <Difficulty level={q.difficulty} />
          </span>
          <OutcomeBar t={q.tally} />
          <b>
            {pct(q.correct)}
            <Hidden> correct</Hidden>
          </b>
        </li>
      ))}
    </ol>
  );
};

const Lessons = ({ w }: { w: Workshop }) => (
  <ol className={s.lessons}>
    {w.lessons.map((l) => (
      <li key={l.title}>
        <LessonLink lesson={l.title} />
        <b>{pct(l.correct)}</b>
        <Meter value={l.correct ?? 0} max={100} />
        <small>
          {l.questions} {l.questions === 1 ? "Question" : "Questions"}
        </small>
      </li>
    ))}
  </ol>
);

const Column = ({ q }: { q: Question }) => {
  const height = (48 * (q.correct ?? 0)) / 100;
  return (
    <>
      <svg width="28" height="48" aria-hidden className={s.column}>
        <rect width="28" height="48" rx="3" />
        <rect y={48 - height} width="28" height={height} rx="3" data-tone="correct" />
      </svg>
      {pct(q.correct)}
    </>
  );
};

function AnswerGrid({ w, bars = false }: { w: Workshop; bars?: boolean }) {
  const links = useLinks();
  return (
    <>
      <a className={s.skip} href="#after-grid">
        Skip the table
      </a>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className={s.box} role="region" aria-label="Answers per Participant and Question" tabIndex={0}>
        <table className={s.grid}>
          <thead>
            <tr>
              <th scope="col" className={s.name}>
                <span className={s.nameLine}>
                  <span className={s.rank} aria-hidden>
                    #
                  </span>
                  Participant
                </span>
              </th>
              <th scope="col" className={s.num}>
                Points
              </th>
              {w.questions.map((q) => (
                <th key={q.number} scope="col">
                  <Link href={links.question(w.number, q.number)} title={q.text}>
                    <span>
                      <Hidden>Question </Hidden>
                      {q.number}
                    </span>
                    {bars && <Column q={q} />}
                  </Link>
                </th>
              ))}
              <td className={s.filler} aria-hidden />
            </tr>
          </thead>
          <tbody>
            {w.attending.map((x) => (
              <tr key={x.id}>
                <th scope="row" className={s.name}>
                  <span className={s.nameLine}>
                    <span className={s.rank}>
                      <Hidden>Rank </Hidden>
                      {x.rank}
                    </span>
                    <Link href={links.participant(x.id)}>{x.nickname}</Link>
                  </span>
                </th>
                <td className={s.num}>{points(x.points)}</td>
                {x.cells.map((state, q) => (
                  <td key={q}>
                    <AnswerCell state={state} />
                  </td>
                ))}
                <td className={s.filler} aria-hidden />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div id="after-grid" tabIndex={-1} className={s.after}>
        <AnswerLegend />
      </div>
    </>
  );
}

/** Below lg, as on the Host control screen (#83): a strip per Participant, nothing scrolls sideways. */
function Strips({ w }: { w: Workshop }) {
  const links = useLinks();
  return (
    <>
      <ol className={s.strips}>
        {w.attending.map((x) => (
          <li key={x.id}>
            <div>
              <span className={s.rank}>
                <Hidden>Rank </Hidden>
                {x.rank}
              </span>
              <Link href={links.participant(x.id)}>{x.nickname}</Link>
              <b>{points(x.points)}</b>
            </div>
            <div className={s.strip}>
              {x.cells.map((state, q) => (
                <AnswerCell key={q} state={state} strip />
              ))}
            </div>
          </li>
        ))}
      </ol>
      <AnswerLegend />
    </>
  );
}

const NotHere = ({ w }: { w: Workshop }) => {
  const missing = w.people.filter((x) => x.could === 0).map((x) => x.nickname);
  return missing.length > 0 ? <p className={s.asOf}>Not attended: {missing.join(", ")}</p> : null;
};

export function SessionPage({ w, variant }: { w: Workshop; variant: string }) {
  const at = Number(useSearchParams().get("q") ?? 1);
  if (w.attending.length === 0) {
    return (
      <>
        <SessionTiles w={w} />
        <Empty heading="Nobody took part in this Session" text="It ran before anybody had joined, so there are no Answers to show." />
      </>
    );
  }
  if (variant === "B") {
    return (
      <>
        <SessionTiles w={w} />
        <AnswerGrid w={w} bars />
        <h2>Lessons to revisit</h2>
        <Lessons w={w} />
      </>
    );
  }
  if (variant === "C") {
    const q = w.questions[at - 1] ?? w.questions[0];
    return (
      <div className={s.master}>
        <section className={s.part}>
          <h2>Questions</h2>
          <QuestionRows w={w} at={q?.number} />
        </section>
        <div className={s.detail}>{q && <QuestionDetail q={q} />}</div>
      </div>
    );
  }
  return (
    <>
      <SessionTiles w={w} />
      <div className={s.twoThirds}>
        <section className={s.part}>
          <h2>Questions</h2>
          <QuestionRows w={w} />
        </section>
        <section className={s.part}>
          <h2>Lessons to revisit</h2>
          <Lessons w={w} />
        </section>
      </div>
      <section className={s.part}>
        <div>
          <h2>Participants</h2>
          <NotHere w={w} />
        </div>
        {variant === "A" && <AnswerGrid w={w} />}
        {variant === "D" && (
          <>
            <div className={s.fromLg}>
              <AnswerGrid w={w} />
            </div>
            <div className={s.belowLg}>
              <Strips w={w} />
            </div>
          </>
        )}
      </section>
    </>
  );
}

// ---- Question ----

type OptionProps = { letter: string; text: string; chosen: number; of: number; tone: "correct" | "wrong" | "timeout" };

const Option = ({ letter, text, chosen, of, tone }: OptionProps) => (
  <li data-right={tone === "correct"} data-timed-out={tone === "timeout"}>
    <em aria-hidden>{letter}</em>
    <span>
      {text}
      {tone === "correct" && (
        <strong>
          <Icon name="check" size={14} /> Correct
        </strong>
      )}
    </span>
    <b>
      {chosen}
      <small>{of === 0 ? "–" : `${Math.round((100 * chosen) / of)}%`}</small>
    </b>
    <Meter value={chosen} max={of} tone={tone} />
  </li>
);

export function QuestionDetail({ q }: { q: Question }) {
  const of = total(q.tally);
  return (
    <section className={`${s.part} ${s.question}`}>
      <p className={s.fullText}>{q.text}</p>
      <p className={s.questionMeta}>
        <Difficulty level={q.difficulty} />
        <span>Lesson</span>
        <LessonLink lesson={q.lesson} />
      </p>
      <ul className={s.options}>
        {q.options.map((o, i) => (
          <Option key={o.text} letter={"ABCD"[i] ?? ""} text={o.text} chosen={o.chosen} of={of} tone={o.right ? "correct" : "wrong"} />
        ))}
        <Option letter="–" text="Timed out" chosen={q.tally.timeout} of={of} tone="timeout" />
      </ul>
      <p className={s.asOf}>{of === 0 ? "Nobody could answer this Question." : `Out of the ${of} Participants who could answer.`}</p>
    </section>
  );
}

export function Pager({ w, q }: { w: Workshop; q: Question }) {
  const links = useLinks();
  const steps = [
    { to: q.number - 1, icon: "left", label: "Previous Question" },
    { to: q.number + 1, icon: "right", label: "Next Question" },
  ] as const;
  return (
    <nav className={s.pager} aria-label="Questions">
      {steps.map(({ to, icon, label }) =>
        to < 1 || to > w.questions.length ? (
          <span key={icon} className={s.button} data-off="true">
            <Icon name={icon} />
            <Hidden>No {label}</Hidden>
          </span>
        ) : (
          <Link key={icon} className={s.button} href={links.question(w.number, to)} title={label}>
            <Icon name={icon} />
            <Hidden>{label}</Hidden>
          </Link>
        ),
      )}
    </nav>
  );
}
