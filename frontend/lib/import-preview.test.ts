import { describe, expect, it } from "vitest";
import {
  IMPORT_FILE_MAX_BYTES,
  importButtonLabel,
  importPreview,
  previewCourse,
  previewMasterclass,
  refuseImportFile,
  type PreviewCourse,
  type PreviewMasterclass,
} from "./import-preview";

const FUNDAMENTALS: PreviewCourse = { id: 1, slug: "testing-fundamentals", title: "Testing Fundamentals", workshops: 3, lessons: 9, questions: 30 };
const PART_TWO: PreviewCourse = {
  id: 2,
  slug: "testing-fundamentals-part-two",
  title: "Testing Fundamentals, part two",
  workshops: 2,
  lessons: 4,
  questions: 12,
};
const COURSES = [FUNDAMENTALS, PART_TWO];

const counts = (easy: number) => ({ easy, medium: 1, hard: 0 });

// An Import file's text: the Course, `workshops` Workshops of `lessonsEach` Lessons, and `questions` Questions.
function importFile({
  slug = "testing-fundamentals",
  title = "Testing Fundamentals",
  workshops = 3,
  lessonsEach = 3,
  questions = 30,
}: { slug?: string; title?: string; workshops?: number; lessonsEach?: number; questions?: number } = {}): string {
  return JSON.stringify({
    course: { slug, title },
    workshops: Array.from({ length: workshops }, (_, w) => ({
      slug: `workshop-${w + 1}`,
      title: `Workshop ${w + 1}`,
      number: w + 1,
      lessons: Array.from({ length: lessonsEach }, (_l, l) => ({ slug: `lesson-${w + 1}-${l + 1}`, title: "Lesson", number: l + 1, url: "https://example.com" })),
    })),
    questions: Array.from({ length: questions }, (_, q) => ({ id: `q-${q}`, lesson: "lesson-1-1", difficulty: "Easy", text: "?", options: [] })),
  });
}

describe("the import preview", () => {
  it("adds a new Course when no Course has the file's slug", () => {
    const preview = importPreview(importFile({ slug: "testing-fundamentals-part-three", title: "Testing Fundamentals, part three", workshops: 4, lessonsEach: 2, questions: 60 }), COURSES, []);

    expect(preview).toEqual({
      kind: "new",
      slug: "testing-fundamentals-part-three",
      title: "Testing Fundamentals, part three",
      figures: [
        { label: "Workshops", inFile: 4, changed: false },
        { label: "Lessons", inFile: 8, changed: false },
        { label: "Questions", inFile: 60, changed: false },
      ],
      openIn: null,
      twin: null,
      notFor: null,
    });
    expect(importButtonLabel(preview)).toBe("Add Course");
  });

  it("updates the Course with the file's slug, its figures now against in the file", () => {
    const preview = importPreview(importFile({ questions: 33 }), COURSES, []);

    expect(preview).toMatchObject({
      kind: "update",
      slug: "testing-fundamentals",
      title: "Testing Fundamentals",
      figures: [
        { label: "Workshops", now: 3, inFile: 3, changed: false },
        { label: "Lessons", now: 9, inFile: 9, changed: false },
        { label: "Questions", now: 30, inFile: 33, changed: true },
      ],
      openIn: null,
      twin: null,
    });
    expect(importButtonLabel(preview)).toBe("Update Course");
  });

  it("matches the slug ignoring case and spaces around it, as the procedure does", () => {
    const preview = importPreview(importFile({ slug: "  Testing-Fundamentals " }), COURSES, []);

    expect(preview).toMatchObject({ kind: "update", slug: "Testing-Fundamentals" });
  });

  it("warns that the same title under another slug adds a second Course", () => {
    const preview = importPreview(importFile({ slug: "testing-fundamentals-2026", title: "testing fundamentals" }), COURSES, []);

    expect(preview).toMatchObject({ kind: "new", twin: { title: "Testing Fundamentals", slug: "testing-fundamentals" } });
  });

  it("warns that a file for another Course leaves the Course it was opened from as it is", () => {
    expect(importPreview(importFile({ slug: "testing-fundamentals-part-two" }), COURSES, [], FUNDAMENTALS)).toMatchObject({
      kind: "update",
      notFor: "Testing Fundamentals",
    });
    expect(importPreview(importFile({ slug: "testing-fundamentals-part-three", title: "Part three" }), COURSES, [], FUNDAMENTALS)).toMatchObject({
      kind: "new",
      notFor: "Testing Fundamentals",
    });
  });

  it("says nothing more for a file for the Course it was opened from", () => {
    expect(importPreview(importFile(), COURSES, [], FUNDAMENTALS)).toMatchObject({ kind: "update", notFor: null });
  });

  it("lets the second-Course warning stand alone when the file is not for the Course it was opened from", () => {
    const preview = importPreview(importFile({ slug: "fundamentals-of-testing", title: "Testing Fundamentals, part two" }), COURSES, [], FUNDAMENTALS);

    expect(preview).toMatchObject({ twin: { slug: "testing-fundamentals-part-two" }, notFor: null });
  });

  it("warns when a Masterclass is Open with this Course", () => {
    const masterclasses: PreviewMasterclass[] = [
      { name: "QA team 2025", courseId: 1, status: "Closed" },
      { name: "Dev team 2026", courseId: 1, status: "Open" },
      { name: "Ops team 2026", courseId: 2, status: "Draft" },
    ];

    expect(importPreview(importFile(), COURSES, masterclasses)).toMatchObject({ openIn: "Dev team 2026" });
    expect(importPreview(importFile({ slug: "testing-fundamentals-part-two" }), COURSES, masterclasses)).toMatchObject({ openIn: null });
  });

  it("gives no preview for a file the browser cannot read", () => {
    const withComments = '{ // the Course\n "course": { "slug": "testing-fundamentals", "title": "Testing Fundamentals" }, }';
    for (const text of [null, withComments, "", "[]", '{"course": {"title": "Testing Fundamentals"}}', '{"course": {"slug": " ", "title": "x"}}']) {
      const preview = importPreview(text, COURSES, []);
      expect(preview).toEqual({ kind: "none" });
      expect(importButtonLabel(preview)).toBe("Import");
    }
  });

  it("counts what it can of a file that breaks the rules, and leaves the judging to the server", () => {
    const text = JSON.stringify({ course: { slug: "testing-fundamentals", title: "Testing Fundamentals" }, workshops: [{ lessons: "none" }, 7], questions: {} });

    expect(importPreview(text, COURSES, [])).toMatchObject({
      kind: "update",
      figures: [
        { label: "Workshops", inFile: 2 },
        { label: "Lessons", inFile: 0 },
        { label: "Questions", inFile: 0 },
      ],
    });
  });

  it("cuts a listed Course down to its size", () => {
    const lesson = { id: 1, slug: "a", title: "A", number: 1, url: "https://example.com", questions: counts(1) };
    const course = {
      id: 1,
      slug: "testing-fundamentals",
      title: "Testing Fundamentals",
      workshops: [
        { id: 1, slug: "unit-tests", title: "Unit tests", number: 1, questions: counts(3), lessons: [lesson, lesson] },
        { id: 2, slug: "test-doubles", title: "Test doubles", number: 2, questions: counts(0), lessons: [lesson] },
      ],
    };

    expect(previewCourse(course)).toEqual({ id: 1, slug: "testing-fundamentals", title: "Testing Fundamentals", workshops: 2, lessons: 3, questions: 5 });
  });

  it("cuts a listed Masterclass down to its name, Course and status", () => {
    const listed = { id: 7, name: "QA team 2026", courseId: 1, courseTitle: "Testing Fundamentals", status: "Open" as const, participants: 12 };

    expect(previewMasterclass(listed)).toEqual({ name: "QA team 2026", courseId: 1, status: "Open" });
  });
});

describe("refusing a chosen file in the browser", () => {
  it("takes a .json file of at most 5,000,000 bytes", () => {
    expect(refuseImportFile({ name: "testing-fundamentals.json", size: IMPORT_FILE_MAX_BYTES })).toBeNull();
    expect(refuseImportFile({ name: "TESTING-FUNDAMENTALS.JSON", size: 184_000 })).toBeNull();
  });

  it("refuses a file over 5,000,000 bytes, naming it", () => {
    expect(refuseImportFile({ name: "testing-fundamentals.json", size: IMPORT_FILE_MAX_BYTES + 1 })).toBe(
      "testing-fundamentals.json is too big. An Import file can be at most 5 MB.",
    );
  });

  it("refuses a file that is not .json, naming it", () => {
    expect(refuseImportFile({ name: "testing-fundamentals.xlsx", size: 48_000 })).toBe(
      "testing-fundamentals.xlsx is not an Import file. Choose a .json file.",
    );
  });
});
