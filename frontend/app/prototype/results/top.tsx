"use client";
// PROTOTYPE, throwaway. The Results tab itself: A stacked, B side by side, C one table, D the verdict.
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { sorted, total, type Data, type Participant, type Sort, type Workshop } from "./data";
import { attended, HeatCell, HeatLegend, Hidden, LIVE, OutcomeBar, pct, RecapLink, title, TopTiles, useHref, useLinks } from "./pieces";
import s from "./results.module.scss";

const SORTS: { key: Sort; label: string }[] = [
  { key: "rank", label: "Leaderboard" },
  { key: "nickname", label: "Nickname" },
  { key: "accuracy", label: "Lowest Accuracy" },
];

function useSort(): Sort {
  const wanted = useSearchParams().get("sort");
  return SORTS.find(({ key }) => key === wanted)?.key ?? "rank";
}

export function SortPick() {
  const sort = useSort();
  const href = useHref();
  const router = useRouter();
  return (
    <fieldset className={s.segmented}>
      <legend className={s.hidden}>Sort Participants by</legend>
      {SORTS.map(({ key, label }) => (
        <label key={key}>
          <input type="radio" name="sort" checked={sort === key} onChange={() => router.replace(href({ sort: key === "rank" ? null : key }), { scroll: false })} />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

type Look = { totals: "start" | "split" | "end"; bare?: boolean; headDetail?: boolean; tight?: boolean };

const STATE_NOTE = { ended: null, running: null, todo: "Not run yet", missed: "Not run" };

function WorkshopHead({ w, detail }: { w: Workshop; detail: boolean }) {
  const links = useLinks();
  const name = (
    <>
      <em>{String(w.number).padStart(2, "0")}</em>
      <span>{w.title}</span>
    </>
  );
  return (
    <th scope="col" className={s.workshop} title={title(w)}>
      {w.state === "ended" ? <Link href={links.session(w.number)}>{name}</Link> : <div>{name}</div>}
      {STATE_NOTE[w.state] && <small>{STATE_NOTE[w.state]}</small>}
      {w.state === "running" && (
        <Link href={LIVE} className={s.running}>
          <i />
          Running
        </Link>
      )}
      {detail && w.state === "ended" && (
        <div className={s.headDetail}>
          <OutcomeBar t={w.tally} counts={false} />
          <small>
            {pct(w.accuracy)} · {attended(w)}
          </small>
        </div>
      )}
    </th>
  );
}

function WorkshopCell({ m, bare }: { m: Participant["mine"][number]; bare?: boolean }) {
  const { state, questions } = m.workshop;
  if (state === "running" || state === "todo") return <Hidden>{state === "todo" ? "Not run yet" : "Session running"}</Hidden>;
  const partOf = m.could > 0 && m.could < questions.length ? { could: m.could, of: questions.length } : undefined;
  return <HeatCell accuracy={m.accuracy} perfect={m.perfect} bare={bare} partOf={partOf} />;
}

const OverallHead = ({ sort }: { sort: Sort }) => (
  <th scope="col" className={s.sum} aria-sort={sort === "accuracy" ? "ascending" : undefined}>
    Overall
    <Hidden> Accuracy</Hidden>
  </th>
);
const PointsHead = () => (
  <th scope="col" className={s.num}>
    Points
  </th>
);

const Overall = ({ accuracy, bare }: { accuracy: number | null; bare?: boolean }) => (
  <td className={s.sum}>
    <HeatCell accuracy={accuracy} bare={bare} none="No Accuracy yet" />
  </td>
);
const Points = ({ points }: { points: number | null }) => <td className={s.num}>{points?.toLocaleString("en")}</td>;

/** The Participant × Workshop heatmap: a table that scrolls in its own box, focusable so arrow keys scroll it. */
export function Heatmap({ d, look }: { d: Data; look: Look }) {
  const sort = useSort();
  const links = useLinks();
  const overallFirst = look.totals !== "end";
  const pointsFirst = look.totals === "start";
  return (
    <>
      <a className={s.skip} href="#after-heatmap">
        Skip the table
      </a>
      {/* Scrolls, so the keyboard has to reach it. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className={s.box} role="region" aria-label="Accuracy per Participant and Workshop" tabIndex={0}>
        <table className={s.heatmap} data-tight={look.tight} data-totals={look.totals}>
          <thead>
            <tr>
              <th scope="col" className={s.name} aria-sort={sort === "nickname" ? "ascending" : undefined}>
                <span className={s.nameLine}>
                  <span className={s.rank} aria-hidden>
                    #
                  </span>
                  Participant
                </span>
              </th>
              {overallFirst && <OverallHead sort={sort} />}
              {pointsFirst && <PointsHead />}
              {d.workshops.map((w) => (
                <WorkshopHead key={w.number} w={w} detail={look.headDetail ?? false} />
              ))}
              {!overallFirst && <OverallHead sort={sort} />}
              {!pointsFirst && <PointsHead />}
              <th scope="col" className={s.recap}>
                Recap
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted(d, sort).map((x) => (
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
                {overallFirst && <Overall accuracy={x.accuracy} bare={look.bare} />}
                {pointsFirst && <Points points={x.points} />}
                {x.mine.map((m) => (
                  <td key={m.workshop.number}>
                    <WorkshopCell m={m} bare={look.bare} />
                  </td>
                ))}
                {!overallFirst && <Overall accuracy={x.accuracy} bare={look.bare} />}
                {!pointsFirst && <Points points={x.points} />}
                <td className={s.recap}>
                  <RecapLink nickname={x.nickname} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className={s.name}>
                <span className={s.nameLine}>
                  <span className={s.rank} />
                  Group
                </span>
              </th>
              {overallFirst && <Overall accuracy={d.accuracy} bare={look.bare} />}
              {pointsFirst && <Points points={null} />}
              {d.workshops.map((w) => (
                <td key={w.number}>
                  {(w.state === "ended" || w.state === "missed") && (
                    <HeatCell accuracy={w.accuracy} bare={look.bare} none={w.state === "missed" ? "Not run" : "Nobody attended"} />
                  )}
                </td>
              ))}
              {!overallFirst && <Overall accuracy={d.accuracy} bare={look.bare} />}
              {!pointsFirst && <Points points={null} />}
              <td className={s.recap} />
            </tr>
          </tfoot>
        </table>
      </div>
      <div id="after-heatmap" tabIndex={-1} className={s.after}>
        <HeatLegend />
      </div>
    </>
  );
}

/** Only while Open: Results are a snapshot, so say when it was taken. */
const AsOf = ({ d }: { d: Data }) =>
  d.scenario.status === "Open" ? (
    <p className={s.asOf}>
      Ended Sessions only, as of 14:32.{" "}
      <button type="button" onClick={() => window.alert("Reloads the page")}>
        Refresh
      </button>
    </p>
  ) : null;

export function SessionRows({ d }: { d: Data }) {
  const links = useLinks();
  return (
    <ul className={s.sessions}>
      {d.ended.map((w) => (
        <li key={w.number}>
          <Link href={links.session(w.number)} className={s.cover}>
            {title(w)}
          </Link>
          <b className={s.big}>
            {pct(w.accuracy)}
            <Hidden> Accuracy</Hidden>
          </b>
          {w.attending.length === 0 ? <span className={s.nobody}>Nobody took part</span> : <OutcomeBar t={w.tally} />}
          <span className={s.fact}>
            <b>{attended(w)}</b> attended
          </span>
          <span className={s.fact}>
            <b>{w.perfect}</b> Perfect score
          </span>
        </li>
      ))}
    </ul>
  );
}

// A: one thing under the other, totals last, as #81 lists them.
export const TopA = ({ d }: { d: Data }) => (
  <>
    <div className={s.tiles}>
      <TopTiles d={d} />
    </div>
    <AsOf d={d} />
    <section className={s.part}>
      <div className={s.partHead}>
        <h2>Participants</h2>
        <SortPick />
      </div>
      <Heatmap d={d} look={{ totals: "end" }} />
    </section>
    <section className={s.part}>
      <h2>Sessions</h2>
      <SessionRows d={d} />
    </section>
  </>
);

// B: a dense matrix of squares on the left, tiles and Session cards on the right.
export function TopB({ d }: { d: Data }) {
  const links = useLinks();
  return (
    <div className={s.beside}>
      <section className={s.part}>
        <div className={s.partHead}>
          <h2>Accuracy, %</h2>
          <SortPick />
        </div>
        <Heatmap d={d} look={{ totals: "start", bare: true, tight: true }} />
      </section>
      <aside className={s.part}>
        <AsOf d={d} />
        <div className={s.tilesTwo}>
          <TopTiles d={d} />
        </div>
        <h2>Sessions</h2>
        {d.ended.map((w) => (
          <div key={w.number} className={s.sessionCard}>
            <div>
              <Link href={links.session(w.number)} className={s.cover}>
                {title(w)}
              </Link>
              <b>{pct(w.accuracy)}</b>
            </div>
            <OutcomeBar t={w.tally} />
            <small>
              {attended(w)} attended · {w.perfect} Perfect score
            </small>
          </div>
        ))}
      </aside>
    </div>
  );
}

// C: no Sessions section; each Workshop's bar and attendance sit in its column header. Tiles become one line.
export const TopC = ({ d }: { d: Data }) => (
  <>
    <p className={s.line}>
      <span>
        <b>{d.participants.length}</b> Participants
      </span>
      <span>
        <b>
          {d.ended.length} / {d.workshops.length}
        </b>{" "}
        Sessions run
      </span>
      <span>
        <b>{pct(d.accuracy)}</b> Accuracy, {d.tally.correct} of {total(d.tally)}
      </span>
      {d.hardest && (
        <span>
          Hardest <b>{title(d.hardest)}</b> {pct(d.hardest.accuracy)}
        </span>
      )}
    </p>
    <AsOf d={d} />
    <SortPick />
    <Heatmap d={d} look={{ totals: "end", headDetail: true }} />
  </>
);

// D, the verdict: A's order, with overall Accuracy beside the Nickname and Points last.
export const TopD = ({ d }: { d: Data }) => (
  <>
    <div className={s.tiles}>
      <TopTiles d={d} />
    </div>
    <section className={s.part}>
      <div className={s.partHead}>
        <div>
          <h2>Accuracy by Workshop</h2>
          <AsOf d={d} />
        </div>
        <SortPick />
      </div>
      <Heatmap d={d} look={{ totals: "split" }} />
    </section>
    <section className={s.part}>
      <h2>Sessions</h2>
      <SessionRows d={d} />
    </section>
  </>
);
