import type { DifficultyCounts } from "./domain";

/** The mix the start-Session panel suggests: up to 2 Easy, 2 Medium and 1 Hard, as the Workshop allows. */
export function suggestedMix(available: DifficultyCounts): DifficultyCounts {
  return { easy: Math.min(2, available.easy), medium: Math.min(2, available.medium), hard: Math.min(1, available.hard) };
}

/**
 * Why a Difficulty mix can't start a Session, or null if it can. Only the total counts: a Difficulty with
 * too few Questions is filled from the others when the Session starts (the server checks too).
 */
export function mixProblem(mix: DifficultyCounts, available: DifficultyCounts): string | null {
  const total = mix.easy + mix.medium + mix.hard;
  const inWorkshop = available.easy + available.medium + available.hard;
  if (total === 0) return "Ask for at least one Question.";
  if (total > inWorkshop) return `The mix asks for ${total} Questions but the Workshop has only ${inWorkshop}.`;
  return null;
}
