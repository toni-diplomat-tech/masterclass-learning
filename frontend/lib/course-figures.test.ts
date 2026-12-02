import { describe, expect, it } from "vitest";
import {
  countOf,
  courseTotals,
  masterclassesPerCourse,
  noQuestionsSummary,
  noQuestionsWarning,
  questionCount,
  sharedMeterMax,
  workshopsWithoutQuestions,
} from "./course-figures";
import type { CourseOverview, LessonOverview, WorkshopWithLessons } from "./courses";
import type { DifficultyCounts } from "./domain";

const counts = (easy: number, medium: number, hard: number): DifficultyCounts => ({ easy, medium, hard });

const lesson = (number: number, questions = counts(0, 0, 0)): LessonOverview => ({
  id: number,
  slug: `lesson-${number}`,
  title: `Lesson ${number}`,
  number,
  url: `https://example.com/testing-fundamentals/${number}`,
  questions,
});

const workshop = (number: number, title: string, questions: DifficultyCounts, lessons: LessonOverview[]): WorkshopWithLessons => ({
  id: 10 + number,
  slug: title.toLowerCase().replaceAll(" ", "-"),
  title,
  number,
  questions,
  lessons,
});

const course = (workshops: WorkshopWithLessons[]): CourseOverview => ({ id: 1, slug: "testing-fundamentals", title: "Testing Fundamentals", workshops });

const testingFundamentals = course([
  workshop(1, "Unit tests", counts(1, 1, 1), [lesson(1, counts(1, 0, 0)), lesson(5, counts(0, 1, 1))]),
  workshop(2, "Test doubles", counts(4, 0, 2), [lesson(1, counts(4, 0, 2))]),
  workshop(3, "Integration tests", counts(0, 0, 0), [lesson(1), lesson(2), lesson(3)]),
]);

describe("a Course's totals", () => {
  it("adds up its Workshops, Lessons and Questions, and the Questions per Difficulty", () => {
    expect(courseTotals(testingFundamentals)).toEqual({ workshops: 3, lessons: 6, questions: 9, difficulty: counts(5, 1, 3) });
  });

  it("is all zero for a Course without Workshops", () => {
    expect(courseTotals(course([]))).toEqual({ workshops: 0, lessons: 0, questions: 0, difficulty: counts(0, 0, 0) });
  });

  it("counts a Workshop's Questions over every Difficulty", () => {
    expect(questionCount(counts(4, 0, 2))).toBe(6);
  });
});

describe("the meter maximum a Course's page shares", () => {
  it("is the largest single Difficulty count of any Workshop", () => {
    expect(sharedMeterMax(testingFundamentals)).toBe(4);
  });

  it("is 0 when the Course has no Questions or no Workshops", () => {
    expect(sharedMeterMax(course([workshop(1, "Unit tests", counts(0, 0, 0), [])]))).toBe(0);
    expect(sharedMeterMax(course([]))).toBe(0);
  });
});

describe("Workshops without Questions", () => {
  it("are listed in order", () => {
    expect(workshopsWithoutQuestions(testingFundamentals).map(({ number }) => number)).toEqual([3]);
  });

  it("are summed up under the Course's title in the list", () => {
    expect(noQuestionsSummary(1)).toBe("1 Workshop has no Questions");
    expect(noQuestionsSummary(2)).toBe("2 Workshops have no Questions");
  });

  it("are named on the Course's page, with the Sessions that can't start", () => {
    expect(noQuestionsWarning(testingFundamentals)).toBe(
      "03 Integration tests has no Questions. Its Session can't start, and neither can any after Workshop 3.",
    );
    const twoEmpty = course([
      workshop(1, "Unit tests", counts(1, 0, 0), []),
      workshop(2, "Test doubles", counts(0, 0, 0), []),
      workshop(4, "Contract tests", counts(0, 0, 0), []),
    ]);
    expect(noQuestionsWarning(twoEmpty)).toBe(
      "02 Test doubles, 04 Contract tests have no Questions. Their Sessions can't start, and neither can any after Workshop 2.",
    );
  });

  it("give no warning when every Workshop has Questions", () => {
    expect(noQuestionsWarning(course([workshop(1, "Unit tests", counts(0, 0, 1), [])]))).toBeNull();
  });
});

describe("Masterclasses per Course", () => {
  it("counts the Masterclasses of each Course", () => {
    const perCourse = masterclassesPerCourse([{ courseId: 1 }, { courseId: 2 }, { courseId: 1 }]);
    expect([perCourse.get(1), perCourse.get(2), perCourse.get(3)]).toEqual([2, 1, undefined]);
  });
});

describe("a count with its term", () => {
  it("is singular for one and plural otherwise", () => {
    expect([countOf(1, "Lesson"), countOf(0, "Lesson"), countOf(5, "Question")]).toEqual(["1 Lesson", "0 Lessons", "5 Questions"]);
  });
});
