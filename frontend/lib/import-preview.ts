import { courseTotals } from "./course-figures";
import type { CourseOverview } from "./courses";
import type { MasterclassStatus } from "./domain";

// What an Import file will do, worked out in the browser before it is sent: a guess from the file's own JSON
// and the Course and Masterclass lists. It checks no rules; the server stays the only judge (ADR 0002).
// Runtime-neutral and pure.

/** The most an Import file may weigh: the Server Action takes 5 MB (`bodySizeLimit`), less its form's overhead. */
export const IMPORT_FILE_MAX_BYTES = 5_000_000;

/** The import's failure: no clear answer, so the Host sends the same file again. */
export const IMPORT_NO_CLEAR_ANSWER =
  "No clear answer from the server. The Course may or may not have changed. Import the same file again: doing it twice is safe.";

/**
 * Why the browser refuses a chosen file before anything is sent (the Import file field's error), or null. Only
 * the name and size count: `accept` does not guard a dropped file.
 */
export function refuseImportFile(file: { name: string; size: number }): string | null {
  if (!file.name.toLowerCase().endsWith(".json")) return `${file.name} is not an Import file. Choose a .json file.`;
  if (file.size > IMPORT_FILE_MAX_BYTES) return `${file.name} is too big. An Import file can be at most 5 MB.`;
  return null;
}

/** A Course as the preview needs it: who it is and its current size. */
export type PreviewCourse = { id: number; slug: string; title: string; workshops: number; lessons: number; questions: number };

/** A Masterclass as the preview needs it: which Course it uses and whether it is Open. */
export type PreviewMasterclass = { name: string; courseId: number; status: MasterclassStatus };

/** One figure of the Course: `now` (only on an update) against what the file holds. */
export type PreviewFigure = { label: "Workshops" | "Lessons" | "Questions"; now?: number; inFile: number; changed: boolean };

export type ImportPreview =
  /** The browser can't read the file (the backend also takes comments and trailing commas): no preview. */
  | { kind: "none" }
  | {
      /** `update` when a Course has the file's slug (trimmed, ignoring case, as the procedure matches it). */
      kind: "new" | "update";
      slug: string;
      title: string;
      figures: PreviewFigure[];
      /** The Open Masterclass that uses this Course: its Workshops and next Sessions change too. */
      openIn: string | null;
      /** A Course with the same title under another slug: this file adds a second one. */
      twin: { title: string; slug: string } | null;
      /** The Course the drawer was opened from, when the file is for another one (it stays as it is). */
      notFor: string | null;
    };

/** The button that sends the file, named after what the preview expects it to do. */
export function importButtonLabel(preview: ImportPreview): "Update Course" | "Add Course" | "Import" {
  if (preview.kind === "update") return "Update Course";
  return preview.kind === "new" ? "Add Course" : "Import";
}

/**
 * What the file will do: add a new Course or update one, its figures now and in the file, and the warnings
 * (which never block). `text` is null when the browser could not read the file. `openedFrom` is the Course
 * whose page opened the drawer.
 */
export function importPreview(
  text: string | null,
  courses: PreviewCourse[],
  masterclasses: PreviewMasterclass[],
  openedFrom?: { id: number; title: string },
): ImportPreview {
  const file = text === null ? null : readFile(text);
  if (!file) return { kind: "none" };

  const known = courses.find((course) => sameKey(course.slug, file.slug));
  const twin = known ? undefined : courses.find((course) => sameKey(course.title, file.title));
  const figures = (["workshops", "lessons", "questions"] as const).map((key): PreviewFigure => {
    const label = key === "workshops" ? "Workshops" : key === "lessons" ? "Lessons" : "Questions";
    return known ? { label, now: known[key], inFile: file[key], changed: known[key] !== file[key] } : { label, inFile: file[key], changed: false };
  });
  const open = known && masterclasses.find((masterclass) => masterclass.courseId === known.id && masterclass.status === "Open");

  return {
    kind: known ? "update" : "new",
    slug: file.slug,
    title: file.title,
    figures,
    openIn: open ? open.name : null,
    twin: twin ? { title: twin.title, slug: twin.slug } : null,
    notFor: openedFrom && !twin && known?.id !== openedFrom.id ? openedFrom.title : null,
  };
}

type FileSize = { slug: string; title: string; workshops: number; lessons: number; questions: number };

// The Course's slug and title and its size, or null when the text is not plain JSON with a Course slug and title.
function readFile(text: string): FileSize | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(raw) || !isObject(raw.course)) return null;
  const { slug, title } = raw.course;
  if (typeof slug !== "string" || typeof title !== "string" || slug.trim() === "") return null;
  const workshops = Array.isArray(raw.workshops) ? raw.workshops : [];
  const lessons = workshops.reduce<number>(
    (count, workshop) => count + (isObject(workshop) && Array.isArray(workshop.lessons) ? workshop.lessons.length : 0),
    0,
  );
  const questions = Array.isArray(raw.questions) ? raw.questions.length : 0;
  return { slug: slug.trim(), title: title.trim(), workshops: workshops.length, lessons, questions };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sameKey(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** A listed Course, cut down to what the preview needs (so the page hands the browser only this). */
export function previewCourse(course: CourseOverview): PreviewCourse {
  const { workshops, lessons, questions } = courseTotals(course);
  return { id: course.id, slug: course.slug, title: course.title, workshops, lessons, questions };
}

/** A listed Masterclass, cut down to what the preview needs. */
export function previewMasterclass({ name, courseId, status }: PreviewMasterclass): PreviewMasterclass {
  return { name, courseId, status };
}
