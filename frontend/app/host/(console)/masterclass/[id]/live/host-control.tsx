"use client";

import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/button";
import { ConfirmAction } from "@/components/confirm-action";
import { ConnectionStatus } from "@/components/connection-status";
import { Countdown } from "@/components/countdown";
import { DifficultyTag } from "@/components/difficulty-tag";
import { Icon } from "@/components/icon";
import { Notice } from "@/components/notice";
import { StatTile, StatTiles } from "@/components/stat-tiles";
import { useCountdown } from "@/lib/countdown";
import type { DifficultyCounts } from "@/lib/domain";
import { workshopLabel } from "@/lib/format";
import type { ActionState } from "@/lib/form-feedback";
import { CLOSE_MASTERCLASS } from "@/lib/host-confirmations";
import {
  useLiveHostControl,
  type HostControlCommands,
  type HostControlStage,
  type HostControlView,
  type Late,
  type QuestionStarted,
} from "@/lib/live-masterclass";
import type { OverviewStep } from "@/lib/masterclass-page";
import { useWide } from "@/lib/use-wide";
import { ProjectorScreenLink } from "../projector-screen-link";
import { MixForm } from "./mix-form";
import { RunSheet, type RunSheetWorkshop } from "./run-sheet";
import styles from "./live.module.scss";

type HostControlState = HostControlView & HostControlCommands;

const HostControlContext = createContext<HostControlState | null>(null);

/**
 * Follows an Open Masterclass live for the Host control screen, for everything inside it (the page header's
 * Close Masterclass and the screen): one store, one hub connection. Renders the page again each time a Session
 * starts or ends (the run sheet and the Next Workshop follow) and once the Masterclass closes.
 */
export function HostControl({ masterclassId, initialParticipants, children }: { masterclassId: number; initialParticipants: number; children: ReactNode }) {
  const live = useLiveHostControl(masterclassId, initialParticipants);
  const router = useRouter();

  useEffect(() => {
    if (live.refresh) router.refresh();
  }, [live.refresh, router]);

  return <HostControlContext value={live}>{children}</HostControlContext>;
}

const running = (stage: HostControlStage) => stage.kind === "question" || stage.kind === "revealed";

/**
 * Close Masterclass in the Live tab's header: disabled during a Session (the server refuses it then) and while
 * the screen is not live. It asks first.
 */
export function LiveCloseMasterclass({ action }: { action: (previous: ActionState, formData: FormData) => Promise<ActionState> }) {
  const live = use(HostControlContext);
  const busy = live !== null && running(live.stage);
  const offline = live !== null && live.connection !== "live";
  return (
    <ConfirmAction
      action={action}
      confirmation={CLOSE_MASTERCLASS}
      label="Close Masterclass"
      icon="power"
      pendingLabel="Closing…"
      triggerTestId="close-masterclass"
      feedbackTestIds={{ refused: "close-masterclass-problems" }}
      disabled={busy || offline}
      disabledReason={busy ? "Not while a Session runs" : "Not while reconnecting"}
    />
  );
}

/**
 * The Host control screen of an Open Masterclass (inside its `HostControl`): the connection and late notices;
 * from `lg` the run sheet (`steps`) beside a slim strip with the running Question (number, Difficulty, text and
 * countdown, never the options) and the tiles (Participants, answered); below `lg` the tiles and a bottom bar
 * with Start Session or the running Question, and the Projector icon. Starting takes two presses: Start, then
 * Start Session in the Difficulty mix, which unfolds in the Next Workshop's row (above the bar on phones);
 * `startOpen` unfolds it at once (Overview's Start Session).
 */
export function HostControlScreen({
  masterclassId,
  steps,
  nextQuestions,
  lastMix,
  startOpen,
}: {
  masterclassId: number;
  steps: { workshop: RunSheetWorkshop; step: OverviewStep }[];
  /** The Next Workshop's Questions per Difficulty (null: none known). */
  nextQuestions: DifficultyCounts | null;
  lastMix: DifficultyCounts | null;
  startOpen: boolean;
}) {
  const live = use(HostControlContext);
  if (!live) throw new Error("HostControlScreen must be inside HostControl");
  const { stage, connection, late, participants, serverNow, startSession, resume } = live;
  const wide = useWide();
  const pathname = usePathname();
  const [mixOpen, setMixOpen] = useState(startOpen);
  const nextStep = steps.find(({ step }) => step === "next")?.workshop;
  const next = nextStep ? { ...nextStep, questions: nextQuestions ?? { easy: 0, medium: 0, hard: 0 } } : null;
  const isLive = connection === "live";
  const sessionRuns = running(stage);
  const showMix = mixOpen && next !== null && !sessionRuns;

  const start = async (mix: DifficultyCounts) => {
    if (!next) return [];
    const problems = await startSession(next.id, mix);
    if (problems.length === 0) {
      setMixOpen(false);
      // Overview's Start Session came with the mix unfolded: a later reload must not unfold it again.
      window.history.replaceState(null, "", pathname);
    }
    return problems;
  };

  const mixForm = next && (
    <MixForm key={next.id} workshop={next} lastMix={lastMix} live={isLive} onStart={start} onCancel={() => setMixOpen(false)} />
  );
  const openMix = (label: string) => (
    <Button icon="play" disabled={!isLive} onClick={() => setMixOpen(true)}>
      {label}
    </Button>
  );

  return (
    <div className={styles.screen}>
      <ConnectionStatus connection={connection} variant="console" />
      {late && <LateNotice key={lateKey(stage, late)} late={late} stage={stage} resume={resume} />}
      <div className={styles.split}>
        <RunSheet
          steps={steps}
          runningState={placeOf(stage)}
          nextAction={!showMix && !sessionRuns && openMix("Start")}
          nextUnfold={showMix && wide && mixForm}
        />
        <div className={styles.body}>
          <QuestionStrip stage={stage} serverNow={serverNow} />
          <Tiles stage={stage} participants={participants} />
        </div>
      </div>
      <section aria-label="Controls" className={styles.bar}>
        {showMix && !wide && <div className={styles.barMix}>{mixForm}</div>}
        <div className={styles.barRow}>
          {stage.kind === "question" && <RunningCountdown question={stage.question} serverNow={serverNow} />}
          <BarText stage={stage} next={next} />
          {!sessionRuns && next && !showMix && openMix("Start Session")}
          <ProjectorScreenLink masterclass={{ id: masterclassId, status: "Open" }} iconOnly />
        </div>
      </section>
    </div>
  );
}

/** "Question 2 of 5" while a Session runs; nothing otherwise. */
function placeOf(stage: HostControlStage): string | undefined {
  if (stage.kind === "question") return `Question ${stage.question.number} of ${stage.question.questionCount}`;
  if (stage.kind === "revealed") return `Question ${stage.revealed.number} of ${stage.revealed.questionCount}, revealed`;
  return undefined;
}

// A new late moment gets a fresh notice (and a fresh Resume).
function lateKey(stage: HostControlStage, late: Late): string {
  if (stage.kind === "question") return `${late} ${stage.question.questionId}`;
  if (stage.kind === "revealed") return `${late} ${stage.revealed.questionId}`;
  return late;
}

const LATE_COPY: Record<Late, string> = {
  reveal: "The Question Reveal is late.",
  next: "The next Question is late.",
};

/**
 * Shown only while live, once the server has gone quiet past what it should have done: the Question Reveal 5 s
 * after the deadline, or the next Question (or the Session's end) 5 s after the reveal pause. Resume asks the
 * backend timer to follow the Session again; it is safe at any time.
 */
function LateNotice({ late, stage, resume }: { late: Late; stage: HostControlStage; resume: () => Promise<void> }) {
  const [status, setStatus] = useState<"idle" | "resuming" | "failed">("idle");
  const what = late === "next" && stage.kind === "revealed" && stage.revealed.lastQuestion ? "The end of the Session is late." : LATE_COPY[late];

  const onResume = async () => {
    setStatus("resuming");
    try {
      await resume();
      setStatus("idle");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <Notice
      tone="warning"
      role="alert"
      action={
        <Button variant="secondary" data-testid="resume-session" loading={status === "resuming"} onClick={onResume}>
          {status === "resuming" ? "Resuming…" : "Resume"}
        </Button>
      }
    >
      <p>
        <strong>{what}</strong> The Session may have stopped; Resume sets it going again.
      </p>
      {status === "failed" && <p>Could not resume. Check the connection and try again.</p>}
    </Notice>
  );
}

/** The running Question's countdown on the server's clock, as a ring; not a live region (a Host has the strip). */
function RunningCountdown({ question, serverNow }: { question: QuestionStarted; serverNow: () => number }) {
  const state = useCountdown(question, serverNow);
  const limitSeconds = Math.round((Date.parse(question.deadline) - Date.parse(question.startedAt)) / 1000);
  return <Countdown state={state} limitSeconds={limitSeconds} announce={false} />;
}

/** From `lg`: the running Question, or its Question Reveal, as a slim strip. Never the options. */
function QuestionStrip({ stage, serverNow }: { stage: HostControlStage; serverNow: () => number }) {
  if (stage.kind !== "question" && stage.kind !== "revealed") return null;
  const question = stage.kind === "question" ? stage.question : stage.revealed;
  return (
    <section aria-label="Running Question" className={styles.strip}>
      {stage.kind === "question" ? (
        <RunningCountdown question={stage.question} serverNow={serverNow} />
      ) : (
        <span className={styles.revealedMark}>
          <Icon name="check" size={20} />
        </span>
      )}
      <div className={styles.stripText}>
        <p className={styles.stripMeta}>
          <span>
            {workshopLabel(question.workshopNumber, question.workshopTitle)} · Question {question.number} of {question.questionCount}
            {stage.kind === "revealed" && " · Revealed"}
          </span>
          <DifficultyTag difficulty={question.difficulty} />
        </p>
        <p className={styles.stripQuestion}>{question.text}</p>
      </div>
    </section>
  );
}

/** The Participants who joined, and how many answered the running (or revealed) Question. */
function Tiles({ stage, participants }: { stage: HostControlStage; participants: number }) {
  return (
    <StatTiles columns={2} label="Now">
      <StatTile label="Participants" value={<span data-testid="participant-count">{participants}</span>} />
      <AnsweredTile stage={stage} />
    </StatTiles>
  );
}

function AnsweredTile({ stage }: { stage: HostControlStage }) {
  if (stage.kind === "question") {
    const { answered, of } = stage;
    return (
      <StatTile
        label="Answered"
        value={<span data-testid="answer-count">{of === null ? answered : `${answered} / ${of}`}</span>}
        meter={of === null ? undefined : { value: answered, max: of }}
      />
    );
  }
  if (stage.kind === "revealed") {
    const { answered, timedOut } = stage.revealed;
    return (
      <StatTile
        label="Answered"
        value={<span data-testid="answer-count">{`${answered} / ${answered + timedOut}`}</span>}
        meter={{ value: answered, max: answered + timedOut }}
        hint={`${timedOut} Timed out`}
      />
    );
  }
  return <StatTile label="Answered" value="–" hint="While a Question runs" />;
}

/** The bottom bar's words: the running Question, or the Next Workshop. */
function BarText({ stage, next }: { stage: HostControlStage; next: RunSheetWorkshop | null }) {
  let label: string;
  let title: string;
  if (stage.kind === "question") {
    const { question, answered, of } = stage;
    label = `Question ${question.number} of ${question.questionCount} · ${answered}${of === null ? "" : `/${of}`} answered`;
    title = question.text;
  } else if (stage.kind === "revealed") {
    label = `Question ${stage.revealed.number} of ${stage.revealed.questionCount} · Revealed`;
    title = stage.revealed.text;
  } else if (next) {
    label = "Next Workshop";
    title = workshopLabel(next.number, next.title);
  } else {
    label = stage.kind === "betweenSessions" && stage.sessionOver ? "Session over" : "No Workshop left";
    title = "Every Workshop has had its Session";
  }
  return (
    <div className={styles.barText}>
      <span className={styles.barLabel}>{label}</span>
      <span className={styles.barTitle}>{title}</span>
    </div>
  );
}
