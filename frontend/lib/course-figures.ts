import type { CourseOverview } from "./courses";
import type { DifficultyCounts } from "./domain";
import { workshopLabel } from "./format";

// The figures of the Courses list and a Course's page, worked out from `listCourses()`. Runtime-neutral.

/** How many Questions the counts hold, every Difficulty together. */
export function questionCount(counts: DifficultyCounts): number {
  return counts.easy + counts.medium + counts.hard;
}

export type CourseTotals = { workshops: number; lessons: number; questions: number; difficulty: DifficultyCounts };

/** A Course's current Workshops, Lessons and Questions, and its Questions per Difficulty. */
export function courseTotals(course: CourseOverview): CourseTotals {
  const difficulty = { easy: 0, medium: 0, hard: 0 };
  let lessons = 0;
  for (const workshop of course.workshops) {
    lessons += workshop.lessons.length;
    difficulty.easy += workshop.questions.easy;
    difficulty.medium += workshop.questions.medium;
    difficulty.hard += workshop.questions.hard;
  }
  return { workshops: course.workshops.length, lessons, questions: questionCount(difficulty), difficulty };
}

/**
 * The one maximum every Difficulty meter on a Course's page shares: the largest single count of any of its
 * Workshops, so a thin Workshop stands out. 0 when the Course has no Questions (the meters stay empty).
 */
export function sharedMeterMax(course: CourseOverview): number {
  return Math.max(0, ...course.workshops.flatMap(({ questions }) => [questions.easy, questions.medium, questions.hard]));
}

/** The Course's Workshops without a current Question, in order. */
export function workshopsWithoutQuestions(course: CourseOverview): CourseOverview["workshops"] {
  return course.workshops.filter((workshop) => questionCount(workshop.questions) === 0);
}

/** The short warning under a Course's title in the list: "1 Workshop has no Questions". */
export function noQuestionsSummary(count: number): string {
  return count === 1 ? "1 Workshop has no Questions" : `${count} Workshops have no Questions`;
}

/**
 * The warning on a Course's page, or null when every Workshop has Questions: "02 Performance tests has no
 * Questions. Its Session can't start, and neither can any after Workshop 2." Only a warning: whether such a
 * Workshop blocks a Masterclass is the procedures' rule.
 */
export function noQuestionsWarning(course: CourseOverview): string | null {
  const empty = workshopsWithoutQuestions(course);
  const [first] = empty;
  if (!first) return null;
  const names = empty.map((workshop) => workshopLabel(workshop.number, workshop.title)).join(", ");
  return empty.length === 1
    ? `${names} has no Questions. Its Session can't start, and neither can any after Workshop ${first.number}.`
    : `${names} have no Questions. Their Sessions can't start, and neither can any after Workshop ${first.number}.`;
}

/** How many Masterclasses use each Course, by Course id (a Course no Masterclass uses is missing). */
export function masterclassesPerCourse(masterclasses: { courseId: number }[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const { courseId } of masterclasses) counts.set(courseId, (counts.get(courseId) ?? 0) + 1);
  return counts;
}

/** "1 Lesson", "5 Lessons": a count with its term. */
export function countOf(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
