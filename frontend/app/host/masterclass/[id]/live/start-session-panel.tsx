"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { DataTable, type Column } from "@/components/data-table";
import { FormFeedback } from "@/components/form-feedback";
import { Notice, type NoticeTone } from "@/components/notice";
import { Eyebrow } from "@/components/page";
import { EmptyState, Hint } from "@/components/text";
import type { WorkshopOverview } from "@/lib/courses";
import { mixProblem, suggestedMix } from "@/lib/difficulty-mix";
import type { DifficultyCounts } from "@/lib/domain";
import { workshopLabel } from "@/lib/format";
import { IDLE, type ActionState } from "@/lib/form-feedback";
import { workshopProgress, type WorkshopStep } from "@/lib/workshop-progress";
import styles from "./projector.module.scss";

const DIFFICULTIES = [
  { key: "easy", label: "Easy" },
  { key: "medium", label: "Medium" },
  { key: "hard", label: "Hard" },
] as const;

const STEP_LABELS: Record<WorkshopStep, string> = { done: "Done", next: "Next", locked: "Locked" };
const STEP_TONES: Record<WorkshopStep, NoticeTone> = { done: "success", next: "primary", locked: "info" };

const NO_QUESTIONS: DifficultyCounts = { easy: 0, medium: 0, hard: 0 };

// The text typed in each mix field, so a field can be cleared while typing; `mixOf` reads it as counts.
type MixEntries = Record<keyof DifficultyCounts, string>;

function entriesOf(mix: DifficultyCounts): MixEntries {
  return { easy: String(mix.easy), medium: String(mix.medium), hard: String(mix.hard) };
}

function count(entry: string): number {
  return Math.max(0, Math.floor(Number(entry) || 0));
}

function mixOf(entries: MixEntries): DifficultyCounts {
  return { easy: count(entries.easy), medium: count(entries.medium), hard: count(entries.hard) };
}

function totalOf(counts: DifficultyCounts): number {
  return counts.easy + counts.medium + counts.hard;
}

// A Difficulty's row in the mix table: how many Questions it has, and its field for how many to ask.
type MixRow = {
  key: keyof DifficultyCounts;
  label: string;
  available: number;
  max: number;
  entry: string;
  problemId: string | undefined;
  onChange: (entry: string) => void;
};

const MIX_COLUMNS: Column<MixRow>[] = [
  { header: "Difficulty", rowHeader: true, cell: (row) => row.label },
  { header: "In the Workshop", kind: "number", testId: (row) => `available-${row.key}`, cell: (row) => row.available },
  { header: "Questions to ask", kind: "number", cell: (row) => <MixInput row={row} /> },
];

function MixInput({ row }: { row: MixRow }) {
  return (
    <input
      type="number"
      min={0}
      max={row.max}
      value={row.entry}
      aria-label={`${row.label} Questions to ask`}
      aria-describedby={row.problemId}
      aria-invalid={row.problemId ? true : undefined}
      onChange={(event) => row.onChange(event.target.value)}
      className={styles.mixInput}
    />
  );
}

/**
 * The start-Session panel, always on the projector between Sessions beside the Join invitation: where the
 * Masterclass has got to in its Course (Workshops that have had their Session done, the Next Workshop
 * next, the rest locked), and the Difficulty mix for the Next Workshop's Session, the only one that can
 * start, beside how many Questions of each Difficulty it has. A mix that can't start says why under its
 * Total and keeps Start disabled (the server checks too); a short Difficulty is filled from the others
 * when the Session starts. Only the server's refusals are alerts. Key it by the Next Workshop so the mix
 * starts afresh when the Next Workshop moves on.
 */
export function StartSessionPanel({
  workshops,
  nextWorkshopId,
  workshopIdsWithSession,
  onStart,
}: {
  workshops: WorkshopOverview[];
  nextWorkshopId: number | null;
  workshopIdsWithSession: number[];
  onStart: (workshopId: number, mix: DifficultyCounts) => Promise<string[]>;
}) {
  const progress = workshopProgress(workshops, nextWorkshopId, workshopIdsWithSession);
  const nextWorkshop = progress.find((p) => p.step === "next")?.workshop;
  const [entries, setEntries] = useState(() => entriesOf(suggestedMix(nextWorkshop?.questions ?? NO_QUESTIONS)));
  const [result, setResult] = useState<ActionState>(IDLE);
  const [starting, setStarting] = useState(false);
  const id = useId();
  const titleId = `${id}-title`;
  const problemId = `${id}-mix-problem`;

  if (workshops.length === 0) return <EmptyState>This Course has no Workshops to run a Session for.</EmptyState>;

  const courseProgress = (
    <ol data-testid="workshop-progress" className={styles.workshops}>
      {progress.map(({ workshop, step }) => (
        <li key={workshop.id} data-step={step}>
          <Notice tone={STEP_TONES[step]} className={styles.workshop}>
            {step === "next" ? (
              <strong>{workshopLabel(workshop.number, workshop.title)}</strong>
            ) : (
              <span>{workshopLabel(workshop.number, workshop.title)}</span>
            )}
            <Eyebrow>{STEP_LABELS[step]}</Eyebrow>
          </Notice>
        </li>
      ))}
    </ol>
  );

  if (!nextWorkshop) {
    return (
      <Card glass aria-labelledby={titleId} className={styles.panel}>
        <div className={styles.panelForm}>
          <h2 id={titleId}>Every Workshop has had its Session</h2>
          {courseProgress}
        </div>
      </Card>
    );
  }

  const available = nextWorkshop.questions;
  const mix = mixOf(entries);
  const problem = mixProblem(mix, available);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (problem) return;
    setStarting(true);
    try {
      const problems = await onStart(nextWorkshop.id, mix);
      setResult(problems.length > 0 ? { kind: "refused", problems } : { kind: "done" });
    } catch {
      setResult({ kind: "failed", error: "The Session could not be started. Try again." });
    } finally {
      setStarting(false);
    }
  };

  return (
    <Card glass aria-labelledby={titleId} className={styles.panel}>
      <form onSubmit={submit} data-testid="start-session" className={styles.panelForm}>
        <h2 id={titleId}>
          Start the Session for {workshopLabel(nextWorkshop.number, nextWorkshop.title)}
        </h2>
        {courseProgress}
        <DataTable
          rows={DIFFICULTIES.map(({ key, label }) => ({
            key,
            label,
            available: available[key],
            max: totalOf(available),
            entry: entries[key],
            problemId: problem ? problemId : undefined,
            onChange: (entry: string) => setEntries({ ...entries, [key]: entry }),
          }))}
          rowKey={({ key }) => key}
          empty={null}
          columns={MIX_COLUMNS}
          footer={["Total", totalOf(available), totalOf(mix)]}
        />
        {problem && (
          <p id={problemId} className={styles.mixProblem}>
            {problem}
          </p>
        )}
        <Hint>A Difficulty with too few Questions is filled from the others.</Hint>
        <FormFeedback state={result} />
        <Button type="submit" size="lg" block disabled={problem !== null} loading={starting}>
          {starting ? "Starting…" : "Start Session"}
        </Button>
      </form>
    </Card>
  );
}
