"use client";
// PROTOTYPE, throwaway. A, B and C disagree about where navigation, Workshops and the main action live. Its shell (VariantA) also hosts ../host-control.
import { useState, type ReactNode } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { averageAccuracy, STEP_LABEL, steps, WORKSHOPS, type Masterclass, type P, type Step } from "./model";
import { Actions, Btn, Icon, LiveSketch, NewForm, ResultsSketch, Ring, Segments, StatusPill, Tabs, Tile } from "./parts";
import s from "./prototype.module.scss";

const pct = (value: number | null) => (value === null ? "–" : `${value}%`);

const Brand = ({ p }: { p: P }) => (
  <button type="button" className={s.brand} onClick={p.toList}>
    <span>&gt;_</span>
    <em>Masterclass Quiz</em>
  </button>
);

const Courses = () => (
  <div className={s.empty}>
    <Icon name="book" size={32} />
    <b>Courses</b>
    <small>Not part of this prototype.</small>
  </div>
);

export function StepMark({ step, number }: { step: Step; number: number }) {
  return (
    <span className={s.mark} data-step={step}>
      {step === "done" && <Icon name="check" size={14} />}
      {step === "locked" && <Icon name="lock" size={12} />}
      {step === "missed" && <Icon name="minus" size={14} />}
      {(step === "next" || step === "running") && number}
    </span>
  );
}

function NavItems({ p, after }: { p: P; after?: () => void }) {
  const on = (go: () => void) => () => {
    after?.();
    go();
  };
  return (
    <>
      <button type="button" title="Masterclasses" aria-current={p.page === "masterclasses" ? "page" : undefined} onClick={on(p.toList)}>
        <Icon name="screen" />
        <em>Masterclasses</em>
      </button>
      <button type="button" title="Courses" aria-current={p.page === "courses" ? "page" : undefined} onClick={on(p.toCourses)}>
        <Icon name="book" />
        <em>Courses</em>
      </button>
    </>
  );
}

function NextBar({ p, m }: { p: P; m: Masterclass }) {
  const next = steps(m).find((w) => w.step === "next" || w.step === "running");
  if (!next || m.status !== "Open") return null;
  return (
    <div className={s.nextBar}>
      <div>
        <small>{STEP_LABEL[next.step]}</small>
        <b>
          {next.number}. {next.title}
        </b>
      </div>
      {next.step === "running" ? (
        <span className={s.row}>
          <i className={s.liveDot} />
          Question 5 of 10
        </span>
      ) : (
        <Btn kind="primary" icon="play" onClick={() => p.start(m.id)}>
          Start Session
        </Btn>
      )}
    </div>
  );
}

// ---- A: Console ------------------------------------------------------------------------------------
// Global sidebar (a rail when collapsed, a sheet on phones), breadcrumbs, underline tabs, dense table, drawer.

// Filled by ../host-control: what the Live tab shows, and its page actions.
type LiveSlots = { live?: ReactNode; actions?: ReactNode };

export function VariantA({ p, runSheet = false, live, actions, courses }: { p: P; runSheet?: boolean; courses?: ReactNode } & LiveSlots) {
  // "auto" (#85): a rail from md to lg, open from lg; the toggle overrides it until a reload. `courses` is filled by ../courses.
  const [rail, setRail] = useState<"auto" | "true" | "false">("auto");
  const [sheet, setSheet] = useState(false);
  const { open } = p;
  return (
    <div className={s.aShell} data-rail={rail} data-sheet={sheet}>
      <header className={s.aPhoneBar}>
        <Btn kind="ghost" icon="menu" title="Menu" onClick={() => setSheet(true)} />
        <Brand p={p} />
      </header>
      {sheet && <button type="button" className={s.scrim} aria-label="Close menu" onClick={() => setSheet(false)} />}
      <aside className={s.aSide}>
        <Brand p={p} />
        <nav className={s.sideNav}>
          <NavItems p={p} after={() => setSheet(false)} />
          {open && (
            <>
              <h4>Open now</h4>
              <button
                type="button"
                title={open.name}
                onClick={() => {
                  setSheet(false);
                  p.show(open.id, "live");
                }}
              >
                <Icon name="pulse" />
                <em>{open.name}</em>
                <i className={s.liveDot} />
              </button>
            </>
          )}
        </nav>
        <footer>
          <div className={s.hideRail}>
            <ThemeToggle />
          </div>
          <Btn kind="ghost" icon="exit" title="Log out" onClick={() => window.location.assign("/prototype/login")}>
            <em>Log out</em>
          </Btn>
          <span className={s.desktopOnly}>
            <Btn kind="ghost" icon="rail" title="Collapse sidebar" onClick={() => setRail(rail === "true" || (rail === "auto" && window.innerWidth < 1024) ? "false" : "true")} />
          </span>
        </footer>
      </aside>
      <main className={s.main}>
        {p.current && <MasterclassA p={p} m={p.current} runSheet={runSheet} live={live} actions={actions} />}
        {!p.current && p.page === "courses" && (courses ?? <Courses />)}
        {!p.current && p.page !== "courses" && <ListA p={p} />}
      </main>
      {p.creating && (
        <>
          <button type="button" className={s.scrim} aria-label="Cancel" onClick={p.cancelNew} />
          <section className={s.drawer} role="dialog" aria-label="New Masterclass">
            <h2>New Masterclass</h2>
            <NewForm p={p} />
          </section>
        </>
      )}
    </div>
  );
}

function ListA({ p }: { p: P }) {
  return (
    <>
      <div className={s.head}>
        <div>
          <h1>Masterclasses</h1>
          <p>Every group you teach a Course to.</p>
        </div>
        <Btn kind="primary" icon="plus" onClick={p.startNew}>
          New Masterclass
        </Btn>
      </div>
      <div className={`${s.card} ${s.flush} ${s.scroller}`}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>Masterclass</th>
              <th>Status</th>
              <th>Workshops</th>
              <th>Participants</th>
              <th>Accuracy</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {p.masterclasses.map((row) => (
              <tr key={row.id} onClick={() => p.show(row.id)}>
                <th>
                  <button type="button" className={s.link}>
                    {row.name}
                  </button>
                  <small>{row.course}</small>
                </th>
                <td>
                  <StatusPill status={row.status} />
                </td>
                <td>
                  <Segments m={row} />
                </td>
                <td>{row.participants}</td>
                <td>{pct(averageAccuracy(row))}</td>
                <td>{row.created}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function MasterclassA({ p, m, runSheet, live, actions }: { p: P; m: Masterclass; runSheet: boolean } & LiveSlots) {
  return (
    <>
      <div className={s.crumbs}>
        <button type="button" onClick={p.toList}>
          Masterclasses
        </button>
        <Icon name="right" size={14} />
        <span>{m.name}</span>
      </div>
      <div>
        <h1>
          {m.name} <StatusPill status={m.status} />
        </h1>
        <p>{m.course}</p>
      </div>
      <div className={s.tabBand}>
        <Tabs p={p} m={m} look="underline" />
        <div className={s.row}>
          {p.tab === "live" && live ? actions : <Actions p={p} m={m} />}
        </div>
      </div>
      {p.tab === "overview" && (
        <>
          <div className={s.tiles}>
            <Tile label="Participants" value={m.participants} />
            <Tile label="Sessions" value={`${m.done} / ${WORKSHOPS.length}`} />
            <Tile label="Accuracy" value={pct(averageAccuracy(m))} />
            <Tile label="Join code" value={m.status === "Open" ? <code>{m.code}</code> : "–"} />
          </div>
          <NextBar p={p} m={m} />
          <h2>Workshops</h2>
          <div className={`${s.card} ${s.flush}`}>
            {steps(m).map((w) => (
              <div key={w.number} className={s.workshopRow} data-step={w.step}>
                <StepMark step={w.step} number={w.number} />
                <b>{w.title}</b>
                <small>{STEP_LABEL[w.step]}</small>
                <span>{pct(w.accuracy)}</span>
              </div>
            ))}
          </div>
        </>
      )}
      {p.tab === "live" && live}
      {p.tab === "live" && !live && !runSheet && (
        <>
          <NextBar p={p} m={m} />
          <LiveSketch m={m} />
        </>
      )}
      {p.tab === "live" && !live && runSheet && (
        <div className={s.liveSplit}>
          <div className={s.belowLg}>
            <NextBar p={p} m={m} />
          </div>
          <div className={s.fromLg}>
            <WorkshopSteps p={p} m={m} />
          </div>
          <div className={s.liveGrid}>
            <LiveSketch m={m} />
          </div>
        </div>
      )}
      {p.tab === "results" && <ResultsSketch m={m} />}
    </>
  );
}

// ---- B: Run sheet ----------------------------------------------------------------------------------
// Inside a Masterclass the sidebar becomes that Masterclass: its Workshops, Start and Close. Cards, inline create.

export function VariantB({ p }: { p: P }) {
  const m = p.current;
  return (
    <div className={s.bShell}>
      <aside className={s.bSide}>
        {m ? (
          <RunSheet p={p} m={m} />
        ) : (
          <>
            <Brand p={p} />
            <nav className={s.sideNav}>
              <NavItems p={p} />
            </nav>
            <footer>
              <ThemeToggle />
              <Btn kind="ghost" icon="exit">
                Log out
              </Btn>
            </footer>
          </>
        )}
      </aside>
      <main className={s.main}>
        {m && <MasterclassB p={p} m={m} />}
        {!m && p.page === "courses" && <Courses />}
        {!m && p.page !== "courses" && <ListB p={p} />}
      </main>
    </div>
  );
}

function WorkshopSteps({ p, m }: { p: P; m: Masterclass }) {
  return (
    <ol className={s.runSheet}>
      {steps(m).map((w) => (
        <li key={w.number} data-step={w.step}>
          <StepMark step={w.step} number={w.number} />
          <span className={s.runText}>
            <b>{w.title}</b>
            <small>
              {STEP_LABEL[w.step]}
              {w.accuracy !== null && ` · ${w.accuracy}%`}
            </small>
          </span>
          {w.step === "next" && m.status === "Open" && (
            <Btn kind="primary" onClick={() => p.start(m.id)}>
              Start
            </Btn>
          )}
          {w.step === "running" && <i className={s.liveDot} />}
        </li>
      ))}
    </ol>
  );
}

function RunSheet({ p, m }: { p: P; m: Masterclass }) {
  return (
    <>
      <button type="button" className={s.backLink} onClick={p.toList}>
        <Icon name="back" size={16} />
        Masterclasses
      </button>
      <div className={s.bTitle}>
        <b>{m.name}</b>
        <StatusPill status={m.status} />
      </div>
      <WorkshopSteps p={p} m={m} />
      <footer>
        <Actions p={p} m={m} />
      </footer>
    </>
  );
}

function MasterclassB({ p, m }: { p: P; m: Masterclass }) {
  const accuracy = averageAccuracy(m);
  return (
    <>
      <div className={s.head}>
        <Tabs p={p} m={m} look="segmented" />
        {m.status === "Open" && (
          <span className={s.codeChip}>
            Join code <code>{m.code}</code>
          </span>
        )}
      </div>
      {p.tab === "overview" && (
        <div className={s.cards}>
          <div className={`${s.card} ${s.bigRing}`}>
            <Ring value={m.done} total={WORKSHOPS.length} label={`${m.done}/${WORKSHOPS.length}`} size={150} />
            <b>Sessions</b>
          </div>
          <div className={`${s.card} ${s.bigRing}`}>
            <Ring value={accuracy ?? 0} total={100} label={pct(accuracy)} size={150} />
            <b>Accuracy</b>
          </div>
          <div className={`${s.card} ${s.bigRing}`}>
            <span className={s.bigNumber}>{m.participants}</span>
            <b>Participants</b>
          </div>
        </div>
      )}
      {p.tab === "live" && <LiveSketch m={m} />}
      {p.tab === "results" && <ResultsSketch m={m} />}
    </>
  );
}

function ListB({ p }: { p: P }) {
  return (
    <>
      <h1>Masterclasses</h1>
      <div className={s.cards}>
        {p.creating ? (
          <section className={s.card}>
            <h3>New Masterclass</h3>
            <NewForm p={p} />
          </section>
        ) : (
          <button type="button" className={`${s.mCard} ${s.newCard}`} onClick={p.startNew}>
            <Icon name="plus" size={24} />
            New Masterclass
          </button>
        )}
        {p.masterclasses.map((row) => (
          <button type="button" key={row.id} className={s.mCard} data-status={row.status} onClick={() => p.show(row.id)}>
            <Ring value={row.done} total={WORKSHOPS.length} label={`${row.done}/${WORKSHOPS.length}`} size={72} />
            <span className={s.runText}>
              <b>{row.name}</b>
              <small>{row.course}</small>
              <span className={s.row}>
                <StatusPill status={row.status} />
                <small>{row.participants} Participants</small>
              </span>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

// ---- C: Top bar ------------------------------------------------------------------------------------
// No sidebar. Masterclass switcher in the bar, Open Masterclass as a hero, Workshop timeline, full-page create,
// tabs docked at the bottom on phones.

export function VariantC({ p }: { p: P }) {
  const m = p.current;
  return (
    <div className={s.cShell}>
      <header className={s.cBar}>
        <Brand p={p} />
        {m ? (
          <select aria-label="Masterclass" value={m.id} onChange={(event) => p.show(Number(event.target.value))}>
            {p.masterclasses.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        ) : (
          <nav className={s.cNav}>
            <NavItems p={p} />
          </nav>
        )}
        <span className={s.cTheme}>
          <ThemeToggle />
        </span>
        <Btn kind="ghost" icon="exit" title="Log out" />
      </header>
      {m && <Tabs p={p} m={m} look="dock" />}
      <main className={`${s.main} ${s.centred}`}>
        {m && <MasterclassC p={p} m={m} />}
        {!m && p.page === "courses" && <Courses />}
        {!m && p.page !== "courses" && !p.creating && <ListC p={p} />}
        {!m && p.creating && (
          <div className={s.newPage}>
            <button type="button" className={s.backLink} onClick={p.cancelNew}>
              <Icon name="back" size={16} />
              Masterclasses
            </button>
            <h1>New Masterclass</h1>
            <NewForm p={p} />
          </div>
        )}
      </main>
    </div>
  );
}

function MasterclassC({ p, m }: { p: P; m: Masterclass }) {
  return (
    <>
      <div className={s.head}>
        <div>
          <h1>
            {m.name} <StatusPill status={m.status} />
          </h1>
          <p>
            {m.course} · {m.participants} Participants
          </p>
        </div>
        <div className={s.row}>
          <Actions p={p} m={m} />
        </div>
      </div>
      {p.tab === "overview" && (
        <ol className={s.timeline}>
          {steps(m).map((w) => (
            <li key={w.number} data-step={w.step}>
              <StepMark step={w.step} number={w.number} />
              <b>{w.title}</b>
              <small>{STEP_LABEL[w.step]}</small>
              {w.accuracy !== null && <Ring value={w.accuracy} total={100} label={`${w.accuracy}%`} size={84} />}
              {w.step === "next" && m.status === "Open" && (
                <Btn kind="primary" icon="play" onClick={() => p.start(m.id)}>
                  Start Session
                </Btn>
              )}
            </li>
          ))}
        </ol>
      )}
      {p.tab === "live" && (
        <>
          <NextBar p={p} m={m} />
          <LiveSketch m={m} />
        </>
      )}
      {p.tab === "results" && <ResultsSketch m={m} />}
    </>
  );
}

function ListC({ p }: { p: P }) {
  const { open } = p;
  return (
    <>
      {open && (
        <section className={s.hero}>
          <div>
            <small>Open now</small>
            <h1>{open.name}</h1>
            <Segments m={open} />
            <p>
              {open.participants} Participants · {open.done} of {WORKSHOPS.length} Sessions
            </p>
          </div>
          <div>
            <small>Join code</small>
            <code>{open.code}</code>
            <Btn kind="primary" icon="pulse" onClick={() => p.show(open.id, "live")}>
              Go to Live
            </Btn>
          </div>
        </section>
      )}
      <div className={s.head}>
        <h2>Masterclasses</h2>
        <Btn kind="primary" icon="plus" onClick={p.startNew}>
          New Masterclass
        </Btn>
      </div>
      {(["Draft", "Closed"] as const).map((status) => (
        <section key={status} className={s.group}>
          <h3>{status}</h3>
          {p.masterclasses
            .filter((row) => row.status === status)
            .map((row) => (
              <button type="button" key={row.id} className={s.line} onClick={() => p.show(row.id)}>
                <b>{row.name}</b>
                <Segments m={row} />
                <span>{pct(averageAccuracy(row))}</span>
                <small>{row.created}</small>
                <Icon name="right" size={16} />
              </button>
            ))}
        </section>
      ))}
    </>
  );
}
