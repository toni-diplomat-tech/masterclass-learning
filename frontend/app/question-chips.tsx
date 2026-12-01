import { Chips } from "@/components/page";
import type { QuestionStarted } from "@/lib/live-masterclass";

/** A Question's meta chips, running or revealed: Workshop · Question 2 of 5 · Difficulty. */
export function QuestionChips({
  question,
}: {
  question: Pick<QuestionStarted, "workshopTitle" | "number" | "questionCount" | "difficulty">;
}) {
  return <Chips items={[question.workshopTitle, `Question ${question.number} of ${question.questionCount}`, question.difficulty]} />;
}
