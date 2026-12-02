import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MasterclassStatus } from "./lib/domain";
import { proxy } from "./proxy";

// The homepage sends a phone that has already joined straight to /play, before the Join code form is
// rendered, but only while its Masterclass is Masterclass Open. The backend (`/api/participants/me`)
// is faked at its HTTP boundary.

const backend = { participants: new Map<string, MasterclassStatus>(), calls: 0, unreachable: false, failing: false };

function participant(masterclassStatus: MasterclassStatus) {
  return {
    id: 41,
    masterclassId: 7,
    masterclassName: "Dev team 2026",
    masterclassStatus,
    nickname: "Curious Otter",
    joinedAt: "2026-01-15T09:00:00Z",
  };
}

async function fakeBackend(input: string, init?: RequestInit): Promise<Response> {
  backend.calls++;
  if (backend.unreachable) throw new TypeError("fetch failed");
  if (backend.failing) return new Response(null, { status: 500 });
  expect(input).toMatch(/\/api\/participants\/me$/);
  const token = /mq_participant=([^;]+)/.exec(new Headers(init?.headers).get("cookie") ?? "")?.[1];
  const status = token ? backend.participants.get(token) : undefined;
  return status ? Response.json(participant(status)) : new Response(null, { status: 401 });
}

beforeEach(() => {
  backend.participants.clear();
  backend.calls = 0;
  backend.unreachable = false;
  backend.failing = false;
  vi.stubGlobal("fetch", fakeBackend);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function openHomepage(path: string, participantToken?: string) {
  const headers = participantToken ? { cookie: `mq_participant=${participantToken}` } : undefined;
  return proxy(new NextRequest(new URL(path, "http://quiz.test"), { headers }));
}

/** Where the browser is sent: the redirect target, or null when the homepage (the Join code form) renders. */
async function sentTo(response: Response | Promise<Response>): Promise<string | null> {
  const location = (await response).headers.get("location");
  return location ? new URL(location).pathname : null;
}

describe("the homepage", () => {
  it("redirects a Participant of a Masterclass Open to /play", async () => {
    backend.participants.set("otter", "Open");

    const response = await openHomepage("/", "otter");

    expect(response.status).toBe(307);
    expect(await sentTo(response)).toBe("/play");
  });

  it("redirects a Participant of a Masterclass Open who scans a QR link to /play", async () => {
    backend.participants.set("otter", "Open");

    expect(await sentTo(openHomepage("/?code=123456", "otter"))).toBe("/play");
  });

  it("shows the Join code form to a Participant of a Masterclass Closed", async () => {
    backend.participants.set("otter", "Closed");

    expect(await sentTo(openHomepage("/?code=123456", "otter"))).toBeNull();
  });

  it("shows the Join code form for a cookie the backend doesn't know", async () => {
    expect(await sentTo(openHomepage("/", "stranger"))).toBeNull();
  });

  it("shows the Join code form without asking the backend when there is no cookie", async () => {
    expect(await sentTo(openHomepage("/"))).toBeNull();
    expect(backend.calls).toBe(0);
  });

  it("shows the Join code form when the backend can't be reached", async () => {
    backend.unreachable = true;

    expect(await sentTo(openHomepage("/", "otter"))).toBeNull();
  });

  it("doesn't hide a backend error behind the Join code form", async () => {
    backend.failing = true;

    await expect(openHomepage("/", "otter")).rejects.toThrow(/HTTP 500/);
  });
});

// A /host page without the Host cookie goes to the login page, with the page to return to as `next`; only a
// GET or HEAD is redirected, so a Server Action runs and its hostFetch redirects. Every Host request passes
// its page on in a request header that the proxy sets itself.

function openHostPage(
  path: string,
  { method = "GET", hostCookie = false, headers = {} }: { method?: string; hostCookie?: boolean; headers?: Record<string, string> } = {},
) {
  const all = new Headers(headers);
  if (hostCookie) all.set("cookie", "mq_host=session");
  return proxy(new NextRequest(new URL(path, "http://quiz.test"), { method, headers: all }));
}

/** The redirect target as path and query, or null when the request passes through. */
async function redirectedTo(response: Response | Promise<Response>): Promise<string | null> {
  const location = (await response).headers.get("location");
  if (!location) return null;
  const url = new URL(location);
  return `${url.pathname}${url.search}`;
}

/** The page the proxy passes on to the server in its request header (Next's override header). */
async function pagePassedOn(response: Response | Promise<Response>): Promise<string | null> {
  return (await response).headers.get("x-middleware-request-x-mq-host-page");
}

describe("a Host page", () => {
  it("sends a visit without the Host cookie to the login page, with the page as next", async () => {
    expect(await redirectedTo(openHostPage("/host/courses"))).toBe("/host/login?next=%2Fhost%2Fcourses");
  });

  it("keeps the query in next but not Next's _rsc parameter", async () => {
    expect(await redirectedTo(openHostPage("/host/courses?sort=title&_rsc=a1b2"))).toBe(
      "/host/login?next=%2Fhost%2Fcourses%3Fsort%3Dtitle",
    );
  });

  it("sends a bare /host to a bare login page", async () => {
    expect(await redirectedTo(openHostPage("/host"))).toBe("/host/login");
  });

  it("redirects a HEAD without the Host cookie too", async () => {
    expect(await redirectedTo(openHostPage("/host/courses", { method: "HEAD" }))).toBe("/host/login?next=%2Fhost%2Fcourses");
  });

  it("lets a POST without the Host cookie through, so the Server Action's hostFetch redirects", async () => {
    const response = openHostPage("/host?_rsc=a1b2", { method: "POST" });

    expect(await redirectedTo(response)).toBeNull();
    expect(await pagePassedOn(response)).toBe("/host");
  });

  it("shows the login page without the Host cookie", async () => {
    expect(await redirectedTo(openHostPage("/host/login?next=%2Fhost%2Fcourses"))).toBeNull();
  });

  it("passes the page on to a visit with the Host cookie", async () => {
    const response = openHostPage("/host/masterclass/12/results?_rsc=a1b2", { hostCookie: true });

    expect(await redirectedTo(response)).toBeNull();
    expect(await pagePassedOn(response)).toBe("/host/masterclass/12/results");
  });

  it("overwrites a page header the browser sent", async () => {
    const response = openHostPage("/host/courses", { hostCookie: true, headers: { "x-mq-host-page": "//evil.test" } });

    expect(await pagePassedOn(response)).toBe("/host/courses");
  });
});
