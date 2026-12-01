import { afterEach, describe, expect, it, vi } from "vitest";
import { HOST_COOKIE } from "@/lib/host-cookie";
import { IDLE } from "@/lib/form-feedback";
import {
  closeMasterclassAction,
  createMasterclassAction,
  deleteMasterclassAction,
  importCourseFile,
  openMasterclassAction,
} from "./actions";

// The Host's Server Actions through their interface only: the backend is a stubbed fetch, the Host
// session cookie comes from a mocked next/headers, and Next's refresh and redirect are stand-ins (there
// is no request outside Next).

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (name === HOST_COOKIE ? { value: "session" } : undefined) }),
  headers: async () => new Headers(),
}));
vi.mock("next/cache", () => ({ refresh: () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect to ${path}`);
  },
  unstable_rethrow: () => undefined,
}));

const DRAFT = 12;

function answer(status: number, body: unknown) {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json(body, { status })));
}

describe("the Host opening a Masterclass", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("opens a Draft when no other Masterclass is Open", async () => {
    answer(200, { id: DRAFT, name: "QA team 2026", status: "Open", joinCode: "123456" });

    expect(await openMasterclassAction(DRAFT)).toEqual({ kind: "done" });
  });

  it("tells the Host which Masterclass to close first when another one is Open", async () => {
    answer(409, { title: "The Masterclass was not opened.", status: 409, problems: ['Close "Dev team 2026" first.'] });

    expect(await openMasterclassAction(DRAFT)).toEqual({ kind: "refused", problems: ['Close "Dev team 2026" first.'] });
  });

  it("asks the Host to try again when the backend fails", async () => {
    answer(500, { title: "Server error" });

    expect(await openMasterclassAction(DRAFT)).toEqual({ kind: "failed", error: "Opening the Masterclass failed. Try again." });
  });
});

describe("the Host closing a Masterclass", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("tells the Host why the Masterclass can't close yet", async () => {
    answer(409, {
      title: "The Masterclass was not closed.",
      status: 409,
      problems: ["A Session is still running; close the Masterclass once it has ended."],
    });

    expect(await closeMasterclassAction(DRAFT)).toEqual({
      kind: "refused",
      problems: ["A Session is still running; close the Masterclass once it has ended."],
    });
  });
});

describe("the Host deleting a Masterclass", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("deletes a Draft or Closed Masterclass", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 204 })));

    expect(await deleteMasterclassAction(DRAFT)).toEqual({ kind: "done" });
  });

  it("treats a Masterclass that is already gone as deleted", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 404 })));

    expect(await deleteMasterclassAction(DRAFT)).toEqual({ kind: "done" });
  });

  it("tells the Host to close an Open Masterclass first", async () => {
    answer(409, {
      title: "The Masterclass was not deleted.",
      status: 409,
      problems: ["An Open Masterclass can't be deleted; close it first."],
    });

    expect(await deleteMasterclassAction(DRAFT)).toEqual({
      kind: "refused",
      problems: ["An Open Masterclass can't be deleted; close it first."],
    });
  });

  it("asks the Host to try again when the backend fails", async () => {
    answer(500, { title: "Server error" });

    expect(await deleteMasterclassAction(DRAFT)).toEqual({ kind: "failed", error: "Deleting the Masterclass failed. Try again." });
  });
});

function form(fields: Record<string, string | File>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

describe("the Host creating a Masterclass", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("names the new Draft", async () => {
    answer(201, { id: DRAFT, name: "QA team 2026", status: "Draft", joinCode: null });

    expect(await createMasterclassAction(IDLE, form({ courseId: "1", name: "QA team 2026" }))).toEqual({
      kind: "done",
      outcome: "QA team 2026",
    });
  });

  it("keeps the typed Name when the backend refuses it", async () => {
    answer(400, { title: "The Masterclass was not created.", status: 400, problems: ["A Masterclass needs a Name."] });

    expect(await createMasterclassAction(IDLE, form({ courseId: "1", name: "  " }))).toEqual({
      kind: "refused",
      problems: ["A Masterclass needs a Name."],
      name: "  ",
    });
  });

  it("keeps the typed Name and asks the Host to try again when the backend fails", async () => {
    answer(500, { title: "Server error" });

    expect(await createMasterclassAction(IDLE, form({ courseId: "1", name: "QA team 2026" }))).toEqual({
      kind: "failed",
      error: "Creating the Masterclass failed. Try again.",
      name: "QA team 2026",
    });
  });
});

function importFile(): File {
  return new File(['{"course":"testing-fundamentals"}'], "testing-fundamentals.json", { type: "application/json" });
}

describe("the Host importing a Course", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("says what was imported", async () => {
    const outcome = {
      courseSlug: "testing-fundamentals",
      courseTitle: "Testing Fundamentals",
      workshops: 3,
      lessons: 9,
      questions: 30,
      questionsAdded: 30,
      questionsUpdated: 0,
      questionsRetired: 0,
    };
    answer(200, outcome);

    expect(await importCourseFile(IDLE, form({ file: importFile() }))).toEqual({ kind: "done", outcome });
  });

  it("passes on why the import file was rejected", async () => {
    answer(400, { title: "The import file was rejected.", status: 400, problems: ["Workshop 02 has no Lessons."] });

    expect(await importCourseFile(IDLE, form({ file: importFile() }))).toEqual({
      kind: "refused",
      problems: ["Workshop 02 has no Lessons."],
    });
  });

  it("asks for a file when none was chosen", async () => {
    expect(await importCourseFile(IDLE, form({}))).toEqual({ kind: "failed", error: "Choose an import file to upload." });
  });

  it("asks the Host to try again when the backend fails", async () => {
    answer(500, { title: "Server error" });

    expect(await importCourseFile(IDLE, form({ file: importFile() }))).toEqual({ kind: "failed", error: "The import failed. Try again." });
  });
});
