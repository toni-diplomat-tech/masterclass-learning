import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOST_COOKIE } from "@/lib/host-cookie";
import { IDLE } from "@/lib/form-feedback";
import {
  closeMasterclassAction,
  createMasterclassAction,
  deleteMasterclassAction,
  importCourseFile,
  login,
  openMasterclassAction,
} from "./actions";

// The Host's Server Actions through their interface only: the backend is a stubbed fetch, the Host
// session cookie comes from a mocked next/headers, and Next's refresh and redirect are stand-ins (there
// is no request outside Next).

// The request a Server Action runs in: whether it carries the Host cookie, and the page proxy.ts passed on.
const request = vi.hoisted(() => ({ hostCookie: true, page: null as string | null, cookieSet: null as string | null }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (name === HOST_COOKIE && request.hostCookie ? { value: "session" } : undefined),
    set: (name: string, value: string) => {
      request.cookieSet = `${name}=${value}`;
    },
  }),
  headers: async () => new Headers(request.page === null ? {} : { "x-mq-host-page": request.page }),
}));
vi.mock("next/cache", () => ({ refresh: () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect to ${path}`);
  },
  // As in Next: a redirect is not the action's failure, it goes on up.
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && error.message.startsWith("redirect to ")) throw error;
  },
}));

beforeEach(() => {
  request.hostCookie = true;
  request.page = null;
  request.cookieSet = null;
});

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

  it("deletes a Draft or Closed Masterclass, then shows the Masterclasses page", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 204 })));

    await expect(deleteMasterclassAction(DRAFT)).rejects.toThrow("redirect to /host");
  });

  it("treats a Masterclass that is already gone as deleted", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 404 })));

    await expect(deleteMasterclassAction(DRAFT)).rejects.toThrow("redirect to /host");
  });

  it("stays with the problems when the backend refuses, without leaving the page", async () => {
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

  it("opens the new Draft's Overview", async () => {
    answer(201, { id: DRAFT, name: "QA team 2026", status: "Draft", joinCode: null });

    await expect(createMasterclassAction(IDLE, form({ courseId: "1", name: "QA team 2026" }))).rejects.toThrow(
      /^redirect to \/host\/masterclass\/12$/,
    );
  });

  it("keeps the typed Name and the chosen Course when the backend refuses it", async () => {
    answer(400, { title: "The Masterclass was not created.", status: 400, problems: ["A Masterclass needs a Name."] });

    expect(await createMasterclassAction(IDLE, form({ courseId: "3", name: "  " }))).toEqual({
      kind: "refused",
      problems: ["A Masterclass needs a Name."],
      name: "  ",
      courseId: 3,
    });
  });

  it("keeps the typed Name and asks the Host to try again when the backend fails", async () => {
    answer(500, { title: "Server error" });

    expect(await createMasterclassAction(IDLE, form({ courseId: "1", name: "QA team 2026" }))).toEqual({
      kind: "failed",
      error: "Creating the Masterclass failed. Try again.",
      name: "QA team 2026",
      courseId: 1,
    });
  });
});

function importFile(): File {
  return new File(['{"course":"testing-fundamentals"}'], "testing-fundamentals.json", { type: "application/json" });
}

const NO_CLEAR_ANSWER =
  "No clear answer from the server. The Course may or may not have changed. Import the same file again: doing it twice is safe.";

describe("the Host importing a Course", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("says what was imported, with the Course's id for See Course", async () => {
    const outcome = {
      courseId: 1,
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

  it("sends the file's text to the backend as it is", async () => {
    const fetch = vi.fn(async () => Response.json({}, { status: 200 }));
    vi.stubGlobal("fetch", fetch);

    await importCourseFile(IDLE, form({ file: importFile() }));

    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/host\/courses\/import$/),
      expect.objectContaining({ method: "POST", body: '{"course":"testing-fundamentals"}' }),
    );
  });

  it("refuses with every problem the backend found, in file order (nothing was changed, so the file is let go)", async () => {
    answer(400, {
      title: "The import file was rejected.",
      status: 400,
      problems: ["Workshop 02 has no Lessons.", "Question 'unit-tests-014' has 2 correct options; exactly one must be correct."],
    });

    expect(await importCourseFile(IDLE, form({ file: importFile() }))).toEqual({
      kind: "refused",
      problems: ["Workshop 02 has no Lessons.", "Question 'unit-tests-014' has 2 correct options; exactly one must be correct."],
    });
  });

  it("refuses an empty file, or none, without asking the backend", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);

    expect(await importCourseFile(IDLE, form({}))).toEqual({ kind: "refused", problems: ["Choose an Import file to upload."] });
    expect(await importCourseFile(IDLE, form({ file: new File([], "testing-fundamentals.json") }))).toEqual({
      kind: "refused",
      problems: ["The Import file is empty."],
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("fails without a clear answer when the backend fails (the Course may have changed, so the file is kept)", async () => {
    answer(500, { title: "Server error" });

    expect(await importCourseFile(IDLE, form({ file: importFile() }))).toEqual({ kind: "failed", error: NO_CLEAR_ANSWER });
  });

  it("fails without a clear answer when the backend times out or can't be reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new DOMException("The operation timed out.", "TimeoutError"))));

    expect(await importCourseFile(IDLE, form({ file: importFile() }))).toEqual({ kind: "failed", error: NO_CLEAR_ANSWER });
  });

  it("fails rather than refuses when the backend answers 400 without problems", async () => {
    answer(400, { title: "Bad request" });

    expect(await importCourseFile(IDLE, form({ file: importFile() }))).toEqual({ kind: "failed", error: NO_CLEAR_ANSWER });
  });
});

function backendLogsIn() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 200, headers: { "set-cookie": "mq_host=fresh; path=/; httponly" } })),
  );
}

describe("the Host logging in", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("says a wrong password as the password's own error", async () => {
    answer(401, { title: "Wrong password." });

    expect(await login(IDLE, form({ password: "guess", next: "/host/courses" }))).toEqual({ kind: "wrong-password" });
  });

  it("asks the Host to try again when the server can't be reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("fetch failed"))));

    expect(await login(IDLE, form({ password: "hostpass" }))).toEqual({
      kind: "failed",
      error: "The server can't be reached. Try again.",
    });
  });

  it("goes back to the page in next, with the new Host cookie", async () => {
    backendLogsIn();

    await expect(login(IDLE, form({ password: "hostpass", next: "/host/courses?sort=title" }))).rejects.toThrow(
      "redirect to /host/courses?sort=title",
    );
    expect(request.cookieSet).toBe("mq_host=fresh");
  });

  it("goes to /host without next", async () => {
    backendLogsIn();

    await expect(login(IDLE, form({ password: "hostpass" }))).rejects.toThrow(/^redirect to \/host$/);
  });

  it.each(["https://evil.test/host", "//evil.test", "/host/../play", "/host/login"])("goes to /host for next %s", async (next) => {
    backendLogsIn();

    await expect(login(IDLE, form({ password: "hostpass", next }))).rejects.toThrow(/^redirect to \/host$/);
  });
});

describe("a Host form sent after the login has ended", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("goes to the login page with the page it came from and ended, without the Host cookie", async () => {
    request.hostCookie = false;
    request.page = "/host/courses?sort=title";
    const backend = vi.fn();
    vi.stubGlobal("fetch", backend);

    await expect(createMasterclassAction(IDLE, form({ courseId: "1", name: "QA team 2026" }))).rejects.toThrow(
      "redirect to /host/login?next=%2Fhost%2Fcourses%3Fsort%3Dtitle&ended=1",
    );
    expect(backend).not.toHaveBeenCalled();
  });

  it("does the same when the backend refuses the Host cookie", async () => {
    request.page = "/host/masterclass/12";
    answer(401, { title: "Unauthorized" });

    await expect(openMasterclassAction(DRAFT)).rejects.toThrow("redirect to /host/login?next=%2Fhost%2Fmasterclass%2F12&ended=1");
  });

  it("says only that the login ended when it came from /host or no page", async () => {
    request.hostCookie = false;
    request.page = "/host";

    await expect(createMasterclassAction(IDLE, form({ courseId: "1", name: "QA team 2026" }))).rejects.toThrow(
      /^redirect to \/host\/login\?ended=1$/,
    );

    request.page = null;
    await expect(deleteMasterclassAction(DRAFT)).rejects.toThrow(/^redirect to \/host\/login\?ended=1$/);
  });
});
