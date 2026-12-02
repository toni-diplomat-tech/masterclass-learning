"use client";
// PROTOTYPE, throwaway (branch prototype/results-tab). Never merge to main.
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, type ReactNode } from "react";
import { COURSE, usePrototype, type Masterclass } from "../back-office/model";
import { StatusPill, Tabs } from "../back-office/parts";
import { VariantA as Shell } from "../back-office/variants";
import o from "../back-office/prototype.module.scss";
import { build, heatRanges, SCENARIOS, spread, type Data, type Scenario, type Workshop } from "./data";
import { Pager, ParticipantPage, QuestionDetail, SessionPage } from "./drill";
import { Empty, LIVE, RecapLink, title, useHref, useLinks, useSteps } from "./pieces";
import { TopA, TopB, TopC, TopD } from "./top";
import s from "./results.module.scss";

const VARIANTS = { A: "Stacked", B: "Side by side", C: "One table", D: "VERDICT: A, Overall first" } as const;
const KEYS = ["A", "B", "C", "D"] as const;
const TOPS = { A: TopA, B: TopB, C: TopC, D: TopD };
const FULL: Scenario = { label: "60 people × 7", status: "Closed", people: 60, ended: 7 };
const IGNORE_KEYS_IN = "input, textarea, select, [role=region], [role=radiogroup]";

const Skeleton = () => (
  <>
    <output className={s.hidden}>Loading…</output>
    <div className={s.tiles} aria-hidden>
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className={s.skeletonTile} />
      ))}
    </div>
    <div className={s.skeletonTable} aria-hidden>
      {Array.from({ length: 12 }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  </>
);

const LiveLink = () => (
  <Link className={s.button} href={LIVE}>
    Go to Live
  </Link>
);

const Failed = () => (
  <Empty
    error
    icon="warn"
    heading="Couldn't load the Results"
    text="Nothing is lost: they are stored with the Masterclass."
    action={
      <button type="button" className={s.button} onClick={() => window.alert("Tries again")}>
        Try again
      </button>
    }
  />
);

/** The states without a heatmap. `null`: show the Results. */
function emptyState({ scenario, ended }: Data): ReactNode {
  if (scenario.show === "loading") return <Skeleton />;
  if (scenario.show === "error") return <Failed />;
  if (ended.length > 0) return null;
  if (scenario.status === "Closed") return <Empty heading="No Session ran in this Masterclass" text="It closed before its first Session ended, so there are no Results." />;
  return (
    <Empty
      heading="Results appear after the first Session ends"
      text={scenario.running ? "The first Session is running now." : undefined}
      action={scenario.status === "Open" ? <LiveLink /> : undefined}
    />
  );
}

type Crumb = { label: string; href?: string };
type Drill = { crumbs: Crumb[]; heading: string; about?: string; actions?: ReactNode; body: ReactNode };

function notEnded(w: Workshop): Drill {
  const running = w.state === "running";
  return {
    crumbs: [{ label: title(w) }],
    heading: title(w),
    body: (
      <Empty
        heading={running ? "This Session is still running" : "This Workshop's Session has not run"}
        text={running ? "Its Results appear here once it ends." : undefined}
        action={running ? <LiveLink /> : undefined}
      />
    ),
  };
}

function useDrill(d: Data, variant: string): Drill | null {
  const params = useSearchParams();
  const links = useLinks();
  const view = params.get("view");
  if (!view) return null;
  const x = d.participants.find(({ id }) => String(id) === params.get("p"));
  const w = d.workshops.find(({ number }) => String(number) === params.get("w"));
  if (view === "participant" && x) {
    return {
      crumbs: [{ label: x.nickname }],
      heading: x.nickname,
      about: "Participant",
      actions: <RecapLink nickname={x.nickname} text />,
      body: <ParticipantPage d={d} x={x} cards={variant === "B"} />,
    };
  }
  if (w && w.state !== "ended") return notEnded(w);
  if (w && view === "session") {
    return { crumbs: [{ label: title(w) }], heading: title(w), about: `Session · ${w.questions.length} Questions`, body: <SessionPage w={w} variant={variant} /> };
  }
  const q = w?.questions.find(({ number }) => String(number) === params.get("q"));
  if (w && q && view === "question") {
    return {
      crumbs: [{ label: title(w), href: links.session(w.number) }, { label: `Question ${q.number}` }],
      heading: `Question ${q.number} of ${w.questions.length}`,
      about: title(w),
      actions: <Pager w={w} q={q} />,
      body: variant === "C" ? <SessionPage w={w} variant="C" /> : <QuestionDetail q={q} />,
    };
  }
  const back = (
    <Link className={s.button} href={links.results}>
      Back to Results
    </Link>
  );
  return { crumbs: [{ label: "Not found" }], heading: "Not found", body: <Empty heading="No such page in these Results" action={back} /> };
}

/** The whole path from md up; on a phone only the way back. */
function Crumbs({ name, drill }: { name: string; drill: Drill | null }) {
  const links = useLinks();
  const trail: Crumb[] = [
    { label: "Masterclasses", href: "/prototype/back-office" },
    { label: name, href: drill ? links.results : undefined },
    ...(drill ? [{ label: "Results", href: links.results }, ...drill.crumbs] : []),
  ];
  return (
    <nav aria-label="Breadcrumbs" className={s.crumbs}>
      <ol>
        {trail.map((c, i) => (
          <li key={i} data-up={i === trail.length - 2}>
            {c.href ? <Link href={c.href}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function ProtoBar({ d, variant }: { d: Data; variant: keyof typeof VARIANTS }) {
  const params = useSearchParams();
  const router = useRouter();
  const href = useHref();
  const steps = useSteps();
  const cycle = (by: number) => router.replace(href({ variant: KEYS[(KEYS.indexOf(variant) + by + KEYS.length) % KEYS.length] ?? "A" }), { scroll: false });

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.closest(IGNORE_KEYS_IN)) return;
      if (event.key === "ArrowLeft") cycle(-1);
      if (event.key === "ArrowRight") cycle(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className={s.protoBar}>
      <button type="button" onClick={() => cycle(-1)} aria-label="Previous variant">
        ←
      </button>
      <b>
        {variant} <span>({VARIANTS[variant]})</span>
      </b>
      <button type="button" onClick={() => cycle(1)} aria-label="Next variant">
        →
      </button>
      <select aria-label="Scenario" value={params.get("scenario") ?? "full"} onChange={(event) => router.push(`?variant=${variant}&scenario=${event.target.value}`)}>
        {Object.entries(SCENARIOS).map(([key, { label }]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
      <button type="button" onClick={() => router.replace(href({ steps: steps === "equal" ? "top" : null }), { scroll: false })} title={`Share of cells per step: ${heatRanges(steps).join(", ")}`}>
        {steps}: {spread(d, steps).join("/")}
      </button>
    </div>
  );
}

export function ResultsPrototype() {
  const real = usePrototype();
  const params = useSearchParams();
  const router = useRouter();
  const links = useLinks();
  const scenario = SCENARIOS[params.get("scenario") ?? "full"] ?? FULL;
  const d = useMemo(() => build(scenario), [scenario]);
  const variant = KEYS.find((k) => k === params.get("variant")) ?? "D";
  const drill = useDrill(d, variant);
  const empty = emptyState(d);
  const Top = TOPS[variant];

  const { status, people, ended, running = false } = scenario;
  const m: Masterclass = { id: 4, name: "Dev team 2026", course: COURSE, status, code: null, participants: people, done: ended, running, created: "30 Nov 2026" };
  const p: typeof real = {
    ...real,
    tab: "results",
    page: "masterclasses",
    open: status === "Open" ? m : null,
    show: (_, tab) => router.push(tab === "results" ? links.results : `/prototype/host-control?m=4&tab=${tab ?? "live"}`),
    toList: () => router.push("/prototype/back-office"),
    toCourses: () => router.push("/prototype/back-office?page=courses"),
  };

  // A and C keep the Masterclass's own header and tabs above a drill-down; B and D let it be a page of its own.
  const ownPage = drill !== null && (variant === "B" || variant === "D");
  const content = (
    <div className={s.page}>
      <Crumbs name={m.name} drill={drill} />
      {!ownPage && (
        <>
          <div>
            <h1>
              {m.name} <StatusPill status={status} />
            </h1>
            <p>{m.course}</p>
          </div>
          <div className={o.tabBand}>
            <Tabs p={p} m={m} look="underline" />
          </div>
        </>
      )}
      {drill && !empty && (
        <div className={s.drillHead}>
          <div>
            {ownPage ? <h1>{drill.heading}</h1> : <h2>{drill.heading}</h2>}
            {drill.about && <p>{drill.about}</p>}
          </div>
          {drill.actions}
        </div>
      )}
      {empty ?? drill?.body ?? <Top d={d} />}
    </div>
  );

  return (
    <div className={`${o.root} ${s.root}`} data-accent="red">
      <Shell p={p} content={content} />
      {process.env.NODE_ENV !== "production" && <ProtoBar d={d} variant={variant} />}
    </div>
  );
}
