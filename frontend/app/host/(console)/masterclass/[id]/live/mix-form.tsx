"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { FormFeedback } from "@/components/form-feedback";
import { Stepper } from "@/components/stepper";
import { mixProblem, startingMix } from "@/lib/difficulty-mix";
import type { DifficultyCounts } from "@/lib/domain";
import { workshopLabel } from "@/lib/format";
import { IDLE, type ActionState } from "@/lib/form-feedback";
import styles from "./live.module.scss";

const DIFFICULTIES = [
  { key: "easy", label: "Easy" },
  { key: "medium", label: "Medium" },
  { key: "hard", label: "Hard" },
] as const;

const total = (counts: DifficultyCounts) => counts.easy + counts.medium + counts.hard;

/**
 * The Difficulty mix for the Next Workshop's Session, the second press of a start: a Stepper per Difficulty
 * (with how many Questions the Workshop has), starting from the Masterclass's last mix if the Workshop has
 * enough Questions for it, else the suggested mix (`startingMix()`). A mix that can't start says why as passive
 * text and keeps Start Session disabled (`mixProblem()`; the server checks too); a short Difficulty is filled
 * from the others. Every problem of a start the server refused shows here, beside the mix. `live` false (not
 * connected) disables Start Session. Key it by the Workshop so it starts afresh for the next one.
 */
export function MixForm({
  workshop,
  lastMix,
  live,
  onStart,
  onCancel,
}: {
  workshop: { id: number; number: number; title: string; questions: DifficultyCounts };
  lastMix: DifficultyCounts | null;
  live: boolean;
  /** Starts the Session; resolves to every reason it was refused (empty: it started). */
  onStart: (mix: DifficultyCounts) => Promise<string[]>;
  onCancel: () => void;
}) {
  const available = workshop.questions;
  const [mix, setMix] = useState(() => startingMix(lastMix, available));
  const [result, setResult] = useState<ActionState>(IDLE);
  const [starting, setStarting] = useState(false);
  const id = useId();
  const problem = mixProblem(mix, available);
  const short = DIFFICULTIES.some(({ key }) => mix[key] > available[key]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (problem) return;
    setStarting(true);
    try {
      const problems = await onStart(mix);
      setResult(problems.length > 0 ? { kind: "refused", problems } : { kind: "done" });
    } catch {
      setResult({ kind: "failed", error: "The Session could not be started. Try again." });
    } finally {
      setStarting(false);
    }
  };

  return (
    <form onSubmit={submit} aria-labelledby={`${id}-title`} data-testid="start-session" className={styles.mix}>
      <p id={`${id}-title`} className={styles.mixTitle}>
        Difficulty mix <span className={styles.mixWorkshop}>for {workshopLabel(workshop.number, workshop.title)}</span>
      </p>
      <div className={styles.mixSteppers}>
        {DIFFICULTIES.map(({ key, label }) => (
          <Stepper
            key={key}
            label={label}
            name={key}
            value={mix[key]}
            min={0}
            max={total(available)}
            hint={`of ${available[key]}`}
            onChange={(value) => setMix({ ...mix, [key]: value })}
          />
        ))}
      </div>
      {problem ? (
        <p className={styles.mixProblem}>{problem}</p>
      ) : (
        short && <p className={styles.mixNote}>A Difficulty with too few Questions is filled from the others.</p>
      )}
      <FormFeedback state={result} />
      <div className={styles.mixActions}>
        <Button type="submit" icon="play" disabled={problem !== null || !live} loading={starting}>
          {starting ? "Starting…" : `Start Session · ${total(mix)}`}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={starting}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
