// PROTOTYPE, throwaway. Courses as a larger ListCourses would return them (Lessons are NOT in today's read), and
// Import files with what the real backend answers: the problem texts are copied from dbo.ImportCourse.

export type Counts = { easy: number; medium: number; hard: number };
export type Lesson = { number: number; title: string; url: string; questions: Counts };
export type Workshop = { number: number; title: string; lessons: Lesson[]; questions: Counts };
export type Course = { id: number; slug: string; title: string; workshops: Workshop[]; masterclasses: number; openIn: string | null };

export const total = (c: Counts) => c.easy + c.medium + c.hard;
export const sum = (all: Counts[]): Counts =>
  all.reduce((a, b) => ({ easy: a.easy + b.easy, medium: a.medium + b.medium, hard: a.hard + b.hard }), { easy: 0, medium: 0, hard: 0 });
export const courseCounts = (c: Course) => sum(c.workshops.map((w) => w.questions));
export const lessonCount = (c: Course) => c.workshops.reduce((n, w) => n + w.lessons.length, 0);
export const pad = (n: number, title: string) => `${String(n).padStart(2, "0")} ${title}`;
export const emptyWorkshops = (c: Course) => c.workshops.filter((w) => total(w.questions) === 0);

type Seed = [title: string, lessons: string[], easy: number, medium: number, hard: number];

function build(id: number, slug: string, title: string, masterclasses: number, openIn: string | null, seeds: Seed[]): Course {
  const workshops = seeds.map(([name, lessons, easy, medium, hard], w) => {
    const share = (n: number, i: number) => Math.floor(n / lessons.length) + (i < n % lessons.length ? 1 : 0);
    const list = lessons.map((lesson, i) => ({
      number: i + 1,
      title: lesson,
      url: `https://example.com/${slug}/${w + 1}/${i + 1}`,
      questions: { easy: share(easy, i), medium: share(medium, i), hard: share(hard, lessons.length - 1 - i) },
    }));
    return { number: w + 1, title: name, lessons: list, questions: { easy, medium, hard } };
  });
  return { id, slug, title, masterclasses, openIn, workshops };
}

const ONE = build(1, "testing-fundamentals", "Testing Fundamentals", 5, "Dev team 2026", [
  ["Unit tests", ["Why we test", "Writing your first test", "Arrange, act, assert", "Naming a test", "One reason to fail"], 9, 8, 4],
  ["Test doubles", ["Stubs and mocks", "Fakes", "When not to mock"], 7, 6, 3],
  ["Integration tests", ["Testing against a real database", "Test containers", "Cleaning up between tests", "Slow tests"], 6, 9, 5],
  ["End-to-end tests", ["Choosing what to cover", "Stable selectors", "Flaky tests"], 8, 5, 2],
  ["Test design", ["Boundaries and equivalence", "Property-based tests", "Mutation testing", "Reading a coverage report"], 5, 8, 6],
]);
const TWO = build(2, "testing-fundamentals-part-two", "Testing Fundamentals, part two", 0, null, [
  ["Contract tests", ["Consumer-driven contracts", "Versioning a contract"], 6, 4, 2],
  ["Performance tests", ["Load profiles", "Reading percentiles"], 0, 0, 0],
  ["Testing in production", ["Feature flags", "Canary releases", "Observability"], 5, 5, 3],
]);
const THREE = build(4, "testing-fundamentals-part-three", "Testing Fundamentals, part three", 0, null, [
  ["Fuzzing", ["What a fuzzer does", "Keeping the seeds", "Triage", "Running it nightly"], 6, 6, 4],
  ["Test data", ["Builders", "Anonymised data", "Seeding"], 5, 6, 4],
  ["Accessibility tests", ["Automated checks", "Keyboard passes", "Screen readers", "Contrast"], 6, 5, 4],
  ["Security tests", ["Dependency scans", "Testing permissions", "Secrets in tests"], 4, 6, 4],
]);
const LONG = build(3, "testing-fundamentals-the-long-edition", "Testing Fundamentals: the complete and unabridged edition for platform, quality and product teams", 12, null,
  Array.from({ length: 12 }, (_, w): Seed => [
    w === 3 ? "Integration tests against databases, queues, caches and everything else that is slow to start" : `Workshop on topic ${w + 1}`,
    Array.from({ length: 11 }, (_l, l) => (l === 2 ? "A Lesson title that goes on for long enough to wrap onto a second line on most screens" : `Lesson ${l + 1}`)),
    24 + w,
    30 - w,
    12,
  ]),
);

export const DATA = { two: "2 Courses", one: "1 Course", long: "Long Course", empty: "No Courses yet", loading: "Loading", error: "Page failed" } as const;
export type DataKey = keyof typeof DATA;
const SETS: Partial<Record<DataKey, Course[]>> = { one: [ONE], two: [ONE, TWO], long: [ONE, TWO, LONG] };
export const coursesFor = (key: DataKey, imported: boolean): Course[] => [...(SETS[key] ?? []), ...(imported ? [THREE] : [])];

// ---- Import files ----------------------------------------------------------------------------------

/** What the browser can read from the file before uploading; null when it can't (the server decides anyway). */
export type Peek = { slug: string; title: string; workshops: number; lessons: number; questions: number } | null;
export type Outcome = { courseId: number; title: string; workshops: number; lessons: number; questions: number; added: number; updated: number; retired: number };
export type Reply = { kind: "done"; outcome: Outcome } | { kind: "refused"; problems: string[] } | { kind: "failed" };
export type Chosen = { name: string; size: number; peek: Peek };

const LESSONS = ["why-we-test", "naming-a-test", "fakes", "flaky-tests", "slow-tests"];
const MANY = Array.from({ length: 40 }, (_, i) => {
  const id = `Question 'unit-tests-${String(i * 3 + 4).padStart(3, "0")}'`;
  const lesson = LESSONS[i % LESSONS.length];
  const texts = [
    `${id} has no correct option; exactly one must be correct.`,
    `${id} names Lesson '${lesson}-old', which is not in the file.`,
    `${id} has Difficulty 'Normal'; it must be Easy, Medium or Hard.`,
    `Option 3 of ${id} has no text.`,
    `${id} has 5 options; it needs 2 to 4.`,
    `Lesson '${lesson}' has URL 'www.example.com/testing-fundamentals/01-unit-tests/${lesson}'; it must start with http:// or https://.`,
  ];
  return texts[i % texts.length] ?? "";
});

const tf = { slug: "testing-fundamentals", title: "Testing Fundamentals", workshops: 5, lessons: 20, questions: 93 };
const good = (peek: Peek) => ({ name: "testing-fundamentals.json", size: 184_000, peek });
export const FILES = {
  update: "Update",
  same: "Unchanged",
  fresh: "New Course",
  twin: "Same title, new slug",
  one: "1 problem",
  many: "40 problems",
  json: "Not valid JSON",
  type: "Wrong file type",
  size: "Too big",
  down: "Server fails",
} as const;
export type FileKey = keyof typeof FILES;

export const CHOSEN: Record<FileKey, Chosen> = {
  update: good(tf),
  same: good({ ...tf, lessons: 19, questions: 91 }),
  fresh: { name: "testing-fundamentals-part-three.json", size: 96_000, peek: { slug: "testing-fundamentals-part-three", title: "Testing Fundamentals, part three", workshops: 4, lessons: 14, questions: 60 } },
  twin: { name: "testing-fundamentals-2026.json", size: 184_000, peek: { ...tf, slug: "testing-fundamentals-2026" } },
  one: good(tf),
  many: good(tf),
  json: good(null),
  type: { name: "testing-fundamentals.xlsx", size: 48_000, peek: null },
  size: { name: "testing-fundamentals-with-pictures.json", size: 8_400_000, peek: null },
  down: good(tf),
};

export function replyFor(key: FileKey, peek: Peek, known: Course | undefined): Reply {
  if (key === "down") return { kind: "failed" };
  if (key === "one") return { kind: "refused", problems: ["Question 'unit-tests-014' has 2 correct options; exactly one must be correct."] };
  if (key === "many") return { kind: "refused", problems: MANY };
  if (key === "json" || !peek) return { kind: "refused", problems: ["The import file is not valid JSON (line 214, position 9)."] };
  const { title, workshops, lessons, questions } = peek;
  const size = { title, workshops, lessons, questions };
  if (!known) return { kind: "done", outcome: { ...size, courseId: 4, added: questions, updated: 0, retired: 0 } };
  const none = key === "same";
  return { kind: "done", outcome: { ...size, courseId: known.id, added: none ? 0 : 4, updated: none ? 0 : 7, retired: none ? 0 : 2 } };
}

/** Browser-side check, before anything is sent. 5 MB is the Server Action limit in next.config.ts, less some room. */
export function refuseFile(file: { name: string; size: number }): string | null {
  if (!file.name.toLowerCase().endsWith(".json")) return `${file.name} is not an Import file. Choose a .json file.`;
  if (file.size > 5_000_000) return `${file.name} is ${(file.size / 1_000_000).toFixed(1)} MB. An Import file can be at most 5 MB.`;
  return null;
}

type Raw = { course?: { slug?: unknown; title?: unknown }; workshops?: { lessons?: unknown[] }[]; questions?: unknown[] };
export function peekInto(text: string): Peek {
  try {
    const raw: Raw = JSON.parse(text);
    const { slug, title } = raw.course ?? {};
    if (typeof slug !== "string" || typeof title !== "string" || !slug.trim()) return null;
    const workshops = raw.workshops ?? [];
    const lessons = workshops.reduce((n, w) => n + (w.lessons?.length ?? 0), 0);
    return { slug: slug.trim(), title: title.trim(), workshops: workshops.length, lessons, questions: raw.questions?.length ?? 0 };
  } catch {
    return null;
  }
}
