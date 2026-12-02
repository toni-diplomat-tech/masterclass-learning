import { Chips } from "@/components/page";
import type { QuestionPlace } from "@/lib/live-masterclass";

/** A Question's meta chips, running or revealed: Workshop · Question 2 of 5 · Difficulty. */
export function QuestionChips({ question }: { question: QuestionPlace }) {
  return <Chips items={[question.workshopTitle, `Question ${question.number} of ${question.questionCount}`, question.difficulty]} />;
}
