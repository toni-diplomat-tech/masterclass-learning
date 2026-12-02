import { afterEach, describe, expect, it, vi } from "vitest";
import { createFakeServer, type FakeServer } from "./fake-hub";
import type { CurrentState, HubEvents } from "./hub";
import type { AnswerResult } from "./types";
import {
  createLiveHostControl,
  createLivePhone,
  createLiveProjectorScreen,
  createLiveRecap,
  type HostControlStore,
  type NextWorkshop,
  type PhoneStore,
  type ProjectorScreenStore,
  type QuestionStarted,
  type SessionLeaderboard,
} from "./index";

// Through the module's interface only: a store from createLiveHostControl/createLiveProjectorScreen/createLivePhone/
// createLiveRecap over the fake hub.

const MASTERCLASS = 7;
const OTHER_MASTERCLASS = 8;
const ME = 41;

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function question(sessionId: number, number: number, questionId = sessionId * 100 + number): HubEvents["QuestionStarted"] {
  return {
    masterclassId: MASTERCLASS,
    sessionId,
    workshopNumber: 1,
    workshopTitle: "Unit tests",
    questionId,
    number,
    questionCount: 3,
    difficulty: "Easy",
    text: `Question ${number} on writing your first test`,
    options: [
      { position: 1, text: "Arrange, act, assert" },
      { position: 2, text: "Assert, act, arrange" },
    ],
    startedAt: "2026-01-15T09:00:00Z",
    deadline: "2026-01-15T09:00:20Z",
    serverNow: "2026-01-15T09:00:00Z",
  };
}

function revealed(started: QuestionStarted, correctOption = 1): HubEvents["QuestionRevealed"] {
  return {
    masterclassId: MASTERCLASS,
    sessionId: started.sessionId,
    workshopNumber: started.workshopNumber,
    workshopTitle: started.workshopTitle,
    questionId: started.questionId,
    number: started.number,
    questionCount: started.questionCount,
    difficulty: started.difficulty,
    text: started.text,
    correctOption,
    options: started.options.map((option) => ({ ...option, answers: 1 })),
    answered: 2,
    timedOut: 0,
    revealedAt: "2026-01-15T09:00:15Z",
    pauseEndsAt: "2026-01-15T09:00:20Z",
    lastQuestion: false,
    serverNow: "2026-01-15T09:00:15Z",
  };
}

function leaderboard(sessionId: number, ended = false, points = 10): SessionLeaderboard {
  return {
    masterclassId: MASTERCLASS,
    sessionId,
    workshopNumber: 1,
    workshopTitle: "Unit tests",
    ended,
    entries: [{ rank: 1, participantId: ME, nickname: "Curious Otter", points, questionPoints: points }],
  };
}

function state(change: Partial<CurrentState> = {}): CurrentState {
  return {
    masterclassId: MASTERCLASS,
    masterclassStatus: "Open",
    step: "Waiting",
    question: null,
    count: null,
    revealed: null,
    ended: null,
    participant: null,
    leaderboard: null,
    nextWorkshop: null,
    serverNow: "2026-01-15T09:00:00Z",
    ...change,
  };
}

const me = (answer: NonNullable<CurrentState["participant"]>["answer"]) => ({ participantId: ME, nickname: "Curious Otter", answer, standing: null });

const count = (started: QuestionStarted, answered: number) => ({
  masterclassId: MASTERCLASS,
  sessionId: started.sessionId,
  questionId: started.questionId,
  answered,
  participants: 5,
});

const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  vi.useRealTimers();
});

function phone(server: FakeServer) {
  const store = createLivePhone(MASTERCLASS, server.connect);
  stops.push(store.start());
  return store;
}

function hostControl(server: FakeServer, initialParticipants = 0): HostControlStore {
  const store = createLiveHostControl(MASTERCLASS, initialParticipants, server.connect);
  stops.push(store.start());
  return store;
}

function serverWith(current: CurrentState | null = state()): FakeServer {
  const server = createFakeServer();
  server.handle("GetCurrentState", () => current);
  server.handle("WatchMasterclass", () => ({ participants: 0 }));
  return server;
}

/** Leaderboard entries: someone ahead, and this phone (rank 2). */
const rival = { rank: 1, participantId: ME + 1, nickname: "Brave Badger", points: 40, questionPoints: 20 };

const mine = (points: number, questionPoints: number) => ({ rank: 2, participantId: ME, nickname: "Curious Otter", points, questionPoints });

/** A phone on a running Question that tapped `option`, and what the server made of it. */
async function phoneThatAnswered(result: AnswerResult, option = 2) {
  const q = question(1, 1);
  const server = serverWith(state({ step: "Question", question: q }));
  server.handle("SubmitAnswer", () => ({ result }));
  const store = phone(server);
  await settle();
  await store.answer(q.questionId, option);
  return { q, server, store };
}

/** A server whose GetCurrentState reply waits until the test sends it. */
function lateServer() {
  let reply!: (current: CurrentState) => void;
  const server = serverWith();
  server.handle("GetCurrentState", () => new Promise<CurrentState>((resolve) => (reply = resolve)));
  return { server, reply: (current: CurrentState) => reply(current) };
}

/** Each time `refresh` turns to a new value other than null: when the page would call router.refresh(). */
function refreshes(store: { subscribe: (listener: () => void) => void; getSnapshot: () => { refresh: string | null } }) {
  const asked: string[] = [];
  let last = store.getSnapshot().refresh;
  store.subscribe(() => {
    const { refresh } = store.getSnapshot();
    if (refresh !== last && refresh !== null) asked.push(refresh);
    last = refresh;
  });
  return asked;
}

/** A started Recap store. */
function recap(server: FakeServer) {
  const store = createLiveRecap(MASTERCLASS, server.connect);
  stops.push(store.start());
  return store;
}

describe("the connection", () => {
  it("is connecting until the first connect has caught up, also while it retries", async () => {
    vi.useFakeTimers();
    const server = serverWith();
    server.failStarts(1);
    const store = phone(server);
    expect(store.getSnapshot().connection).toBe("connecting");

    await vi.advanceTimersByTimeAsync(0);
    expect(store.getSnapshot().connection).toBe("connecting");

    await vi.advanceTimersByTimeAsync(5000);
    expect(store.getSnapshot().connection).toBe("live");
  });

  it("is reconnecting from a drop until the resync has caught up", async () => {
    let resynced!: () => void;
    const server = serverWith();
    const store = hostControl(server);
    await settle();

    server.drop();
    expect(store.getSnapshot().connection).toBe("reconnecting");

    server.handle("GetCurrentState", () => new Promise<CurrentState>((resolve) => (resynced = () => resolve(state()))));
    server.reconnect();
    await settle();
    expect(store.getSnapshot().connection).toBe("reconnecting");

    resynced();
    await settle();
    expect(store.getSnapshot().connection).toBe("live");
  });

  it("is lost once closed; the phone quietly starts again every 5 s until it is live", async () => {
    vi.useFakeTimers();
    const server = serverWith();
    const store = phone(server);
    await vi.advanceTimersByTimeAsync(0);

    server.close();
    server.failStarts(1);
    expect(store.getSnapshot().connection).toBe("lost");

    await vi.advanceTimersByTimeAsync(5000);
    expect(store.getSnapshot().connection).toBe("lost");

    await vi.advanceTimersByTimeAsync(5000);
    expect(store.getSnapshot().connection).toBe("live");
  });

  it("is never lost on the Host control screen: once closed it reads as reconnecting and starts again every 5 s, however long", async () => {
    vi.useFakeTimers();
    const server = serverWith();
    const store = hostControl(server);
    await vi.advanceTimersByTimeAsync(0);
    const seen = new Set<string>();
    store.subscribe(() => seen.add(store.getSnapshot().connection));

    server.close();
    server.failStarts(60);
    await vi.advanceTimersByTimeAsync(5 * 60 * 1000);
    expect(store.getSnapshot().connection).toBe("reconnecting");

    server.handle("GetCurrentState", () => state({ step: "Ended", ended: ended(1, TEST_DOUBLES) }));
    await vi.advanceTimersByTimeAsync(5000);

    expect(store.getSnapshot()).toMatchObject({ stage: { kind: "betweenSessions", sessionOver: true }, connection: "live" });
    expect([...seen].toSorted()).toEqual(["live", "reconnecting"]);
  });
});

describe("connecting", () => {
  it("restores where the Session stands from GetCurrentState", async () => {
    const q = question(1, 2);
    const server = serverWith(state({ step: "Question", question: q, count: count(q, 3), participant: me(null) }));
    const store = phone(server);
    expect(store.getSnapshot()).toEqual({
      screen: { kind: "waiting", sessionOver: false, score: null, recapLink: false },
      connection: "connecting",
      refresh: null,
      serverNow: expect.any(Function),
    });

    await settle();

    expect(store.getSnapshot()).toEqual({
      screen: { kind: "question", question: q, chosen: null, canAnswer: true, answerLocked: false, refusal: null },
      connection: "live",
      refresh: null,
      serverNow: expect.any(Function),
    });
    expect(server.calls).toEqual([{ method: "GetCurrentState", args: [MASTERCLASS] }]);
  });

  it("gives the Host control screen the Participant count from WatchMasterclass, before the current state", async () => {
    const server = serverWith();
    server.handle("WatchMasterclass", () => ({ participants: 12 }));
    const store = hostControl(server, 10);
    expect(store.getSnapshot()).toMatchObject({ participants: 10, stage: { kind: "loading" } });

    await settle();

    expect(store.getSnapshot()).toMatchObject({ participants: 12, connection: "live" });
    expect(server.calls.map((call) => call.method)).toEqual(["WatchMasterclass", "GetCurrentState"]);
  });

  it("notifies subscribers and ignores everything once stopped", async () => {
    const server = serverWith();
    const store = createLivePhone(MASTERCLASS, server.connect);
    const listener = vi.fn();
    store.subscribe(listener);
    const stop = store.start();
    await settle();
    expect(listener).toHaveBeenCalled();

    stop();
    server.broadcast("QuestionStarted", question(1, 1));

    expect(store.getSnapshot()).toMatchObject({ screen: { kind: "waiting" }, connection: "connecting" });
  });
});

describe("stopping while it starts", () => {
  // React's Strict Mode starts, stops and starts every live screen at once in development. Stopping a
  // connection in the middle of its start aborts it, and SignalR logs that abort as an error.
  it("lets the start finish before it stops the connection, so no start is aborted, and the next start goes live", async () => {
    const server = serverWith();
    const store = createLiveProjectorScreen(MASTERCLASS, 0, server.connect);
    const stopFirst = store.start();
    stopFirst();
    stops.push(store.start());
    await settle();

    expect(server.abortedStarts).toBe(0);
    expect(server.stoppedConnections).toBe(1);
    expect(store.getSnapshot()).toMatchObject({ connection: "live", stage: { kind: "beforeFirstSession" } });
  });

  it("makes no call on a connection that finished starting after it was stopped", async () => {
    const server = serverWith();
    const store = createLivePhone(MASTERCLASS, server.connect);
    store.start()();
    await settle();

    expect(server.calls).toEqual([]);
    expect(server.stoppedConnections).toBe(1);
    expect(store.getSnapshot().connection).toBe("connecting");
  });
});

describe("broadcasts", () => {
  it("ignore other Masterclasses", async () => {
    const server = serverWith();
    const store = hostControl(server, 3);
    await settle();

    server.broadcast("QuestionStarted", { ...question(1, 1), masterclassId: OTHER_MASTERCLASS });
    server.broadcast("ParticipantCountUpdated", { masterclassId: OTHER_MASTERCLASS, participants: 9 });
    server.broadcast("MasterclassClosed", { masterclassId: OTHER_MASTERCLASS });

    expect(store.getSnapshot()).toMatchObject({ stage: { kind: "betweenSessions" }, participants: 3, refresh: null });
  });

  it("only ever raise the answer count and the Participant count", async () => {
    const server = serverWith();
    const store = hostControl(server, 4);
    await settle();
    const q = question(1, 1);
    server.broadcast("QuestionStarted", q);

    server.broadcast("AnswerCountUpdated", count(q, 3));
    server.broadcast("AnswerCountUpdated", count(q, 2));
    server.broadcast("AnswerCountUpdated", count(question(1, 2), 4));
    server.broadcast("ParticipantCountUpdated", { masterclassId: MASTERCLASS, participants: 6 });
    server.broadcast("ParticipantCountUpdated", { masterclassId: MASTERCLASS, participants: 5 });

    expect(store.getSnapshot()).toMatchObject({ stage: { kind: "question", answered: 3 }, participants: 6 });
  });

  it("show a leaderboard only with its own Session", async () => {
    const server = serverWith();
    const store = projectorScreen(server);
    await settle();

    server.broadcast("LeaderboardUpdated", leaderboard(1, true));
    server.broadcast("QuestionRevealed", revealed(question(2, 1)));

    expect(store.getSnapshot().stage).toMatchObject({ kind: "revealed", leaderboard: null });
  });
});

describe("a current state that arrives late", () => {
  it("does not move the Session backwards past a newer broadcast", async () => {
    const q = question(1, 1);
    const { server, reply } = lateServer();
    const store = phone(server);
    await settle();

    server.broadcast("QuestionRevealed", revealed(q));
    reply(state({ step: "Question", question: q, count: count(q, 1) }));
    await settle();

    expect(store.getSnapshot().screen).toMatchObject({ kind: "revealed" });
  });

  it("keeps the higher answer count of the same Question", async () => {
    const q = question(1, 1);
    const { server, reply } = lateServer();
    const store = hostControl(server);
    await settle();

    server.broadcast("QuestionStarted", q);
    server.broadcast("AnswerCountUpdated", count(q, 4));
    reply(state({ step: "Question", question: q, count: count(q, 2) }));
    await settle();

    expect(store.getSnapshot().stage).toMatchObject({ kind: "question", answered: 4 });
  });

  it("keeps a final leaderboard over the same Session's earlier one", async () => {
    const q = question(1, 3);
    const { server, reply } = lateServer();
    const store = projectorScreen(server);
    await settle();

    server.broadcast("SessionEnded", { masterclassId: MASTERCLASS, sessionId: 1, endedAt: "2026-01-15T09:05:00Z", nextWorkshop: null });
    server.broadcast("LeaderboardUpdated", leaderboard(1, true, 30));
    reply(state({ step: "Revealed", revealed: revealed(q), leaderboard: leaderboard(1, false, 20) }));
    await settle();

    expect(store.getSnapshot().stage).toEqual({
      kind: "betweenSessions",
      participants: 0,
      nextWorkshop: null,
      leaderboard: leaderboard(1, true, 30),
    });
  });
});

describe("reconnecting", () => {
  it("resyncs and merges what was missed", async () => {
    const q = question(1, 1);
    let current = state({ step: "Question", question: q, count: count(q, 1) });
    const server = serverWith();
    server.handle("GetCurrentState", () => current);
    const store = projectorScreen(server);
    await settle();

    server.drop();
    current = state({ step: "Revealed", revealed: revealed(q), leaderboard: leaderboard(1) });
    server.reconnect();
    await settle();

    expect(store.getSnapshot()).toMatchObject({ connection: "live", stage: { kind: "revealed", leaderboard: leaderboard(1) } });
    expect(server.calls.filter((call) => call.method === "GetCurrentState")).toHaveLength(2);
  });

  it("retries a resync that failed after a reconnect", async () => {
    vi.useFakeTimers();
    const server = serverWith();
    const store = phone(server);
    await vi.advanceTimersByTimeAsync(0);

    server.drop();
    let failures = 1;
    server.handle("GetCurrentState", () => {
      if (failures-- > 0) throw new Error("Hub method failed");
      return state();
    });
    server.reconnect();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getSnapshot().connection).toBe("reconnecting");

    await vi.advanceTimersByTimeAsync(5000);
    expect(store.getSnapshot().connection).toBe("live");
  });

  it("stops retrying a failed resync once stopped", async () => {
    vi.useFakeTimers();
    const server = serverWith();
    const store = createLivePhone(MASTERCLASS, server.connect);
    const stop = store.start();
    await vi.advanceTimersByTimeAsync(0);

    server.drop();
    server.handle("GetCurrentState", () => {
      throw new Error("Hub method failed");
    });
    server.reconnect();
    await vi.advanceTimersByTimeAsync(0);
    const resyncs = server.calls.length;

    stop();
    await vi.advanceTimersByTimeAsync(20000);

    expect(server.calls).toHaveLength(resyncs);
    expect(store.getSnapshot().connection).not.toBe("live");
  });

  it("restores the phone's locked Answer and its outcome from the server", async () => {
    const q = question(1, 1);
    let current = state({
      step: "Question",
      question: q,
      participant: me({ questionId: q.questionId, canAnswer: true, option: 2, outcome: null }),
    });
    const server = serverWith();
    server.handle("GetCurrentState", () => current);
    const store = phone(server);
    await settle();

    expect(store.getSnapshot().screen).toMatchObject({ chosen: 2, canAnswer: false, answerLocked: true, refusal: null });

    server.drop();
    current = state({
      step: "Revealed",
      revealed: revealed(q, 2),
      participant: me({ questionId: q.questionId, canAnswer: true, option: 2, outcome: "Incorrect" }),
    });
    server.reconnect();
    await settle();

    // The server's outcome counts, even where the reveal alone would say otherwise.
    expect(store.getSnapshot().screen).toMatchObject({ kind: "revealed", chosen: 2, result: { text: "Incorrect", tone: "wrong" } });
  });

  it("restores a Question the Participant joined too late to answer", async () => {
    const q = question(1, 1);
    const server = serverWith(
      state({
        step: "Question",
        question: q,
        participant: me({ questionId: q.questionId, canAnswer: false, option: null, outcome: null }),
      }),
    );
    const store = phone(server);
    await settle();

    expect(store.getSnapshot().screen).toMatchObject({
      chosen: null,
      canAnswer: false,
      answerLocked: false,
      refusal: "You joined during this Question. The next one is yours.",
    });

    server.broadcast("QuestionRevealed", revealed(q));
    expect(store.getSnapshot().screen).toMatchObject({ result: { text: "You joined during this Question.", tone: "note" } });
  });
});

describe("the phone's screen", () => {

  it("waits for the Host between Sessions", async () => {
    const store = phone(serverWith());
    await settle();

    expect(store.getSnapshot().screen).toEqual({ kind: "waiting", sessionOver: false, score: null, recapLink: false });
  });

  it("sends an Answer and locks it in; the reveal says Correct and adds the Question's points", async () => {
    const q = question(1, 1);
    const server = serverWith(state({ step: "Question", question: q, participant: me(null) }));
    server.handle("SubmitAnswer", () => ({ result: "Accepted" }));
    const store = phone(server);
    await settle();
    expect(store.getSnapshot().screen).toEqual({ kind: "question", question: q, chosen: null, canAnswer: true, answerLocked: false, refusal: null });

    const answering = store.answer(q.questionId, 1);
    expect(store.getSnapshot().screen).toMatchObject({
      chosen: 1,
      canAnswer: false,
      answerLocked: false,
      refusal: null,
    });
    await answering;

    expect(server.calls.at(-1)).toEqual({ method: "SubmitAnswer", args: [q.questionId, 1] });
    expect(store.getSnapshot().screen).toMatchObject({ chosen: 1, canAnswer: false, answerLocked: true, refusal: null });

    server.broadcast("QuestionRevealed", revealed(q, 1));
    server.broadcast("LeaderboardUpdated", { ...leaderboard(1), entries: [rival, mine(30, 10)] });
    expect(store.getSnapshot().screen).toEqual({
      kind: "revealed",
      revealed: revealed(q, 1),
      chosen: 1,
      result: { text: "Correct", tone: "correct" },
      score: { points: 30, rank: 2, of: 2, final: false },
    });
  });

  it.each([
    ["TooLate", "Too late: time ran out before your Answer arrived."],
    ["JoinedAfterStart", "You joined during this Question. The next one is yours."],
    ["UnknownOption", "Your Answer was not accepted."],
  ] as const)("says why an Answer was refused (%s)", async (result, text) => {
    const { store } = await phoneThatAnswered(result);

    expect(store.getSnapshot().screen).toMatchObject({ chosen: 2, canAnswer: false, answerLocked: false, refusal: text });
  });

  it("locks in an earlier Answer the server already had", async () => {
    const { store } = await phoneThatAnswered("AlreadyAnswered");

    expect(store.getSnapshot().screen).toMatchObject({ answerLocked: true, refusal: null });
  });

  it.each([
    ["Accepted", 1, { text: "Correct", tone: "correct" }, 1],
    ["Accepted", 2, { text: "Incorrect", tone: "wrong" }, 2],
    ["TooLate", 1, { text: "Timed out", tone: "wrong" }, null],
    // The tap isn't necessarily the earlier Answer that counts, so no option is marked as chosen.
    ["AlreadyAnswered", 1, { text: "Your earlier Answer counts.", tone: "note" }, null],
  ] as const)("reveals the outcome of an Answer that was %s (option %i)", async (result, option, shown, chosen) => {
    const { q, server, store } = await phoneThatAnswered(result, option);

    server.broadcast("QuestionRevealed", revealed(q, 1));

    expect(store.getSnapshot().screen).toMatchObject({ kind: "revealed", chosen, result: shown });
  });

  it("reveals Timed out without an Answer, and a note for joining during the Question", async () => {
    const q = question(1, 1);
    const server = serverWith(state({ step: "Question", question: q }));
    const store = phone(server);
    await settle();

    server.broadcast("QuestionRevealed", revealed(q));
    expect(store.getSnapshot().screen).toMatchObject({ result: { text: "Timed out", tone: "wrong" }, score: null });

    server.handle("GetCurrentState", () =>
      state({
        step: "Revealed",
        revealed: revealed(q),
        participant: me({ questionId: q.questionId, canAnswer: false, option: null, outcome: null }),
      }),
    );
    server.drop();
    server.reconnect();
    await settle();
    expect(store.getSnapshot().screen).toMatchObject({ result: { text: "You joined during this Question.", tone: "note" } });
  });

  it("forgets an Answer that could not be sent, so the Participant can tap again", async () => {
    const q = question(1, 1);
    const server = serverWith(state({ step: "Question", question: q }));
    server.handle("SubmitAnswer", () => {
      throw new Error("Connection lost");
    });
    const store = phone(server);
    await settle();

    await store.answer(q.questionId, 1);

    expect(store.getSnapshot().screen).toMatchObject({ chosen: null, canAnswer: true, answerLocked: false, refusal: null });
  });

  it("shows Session over with the final rank and the Recap link", async () => {
    const server = serverWith(state({ participant: me(null) }));
    const store = phone(server);
    await settle();

    server.broadcast("SessionEnded", { masterclassId: MASTERCLASS, sessionId: 1, endedAt: "2026-01-15T09:05:00Z", nextWorkshop: null });
    server.broadcast("LeaderboardUpdated", { ...leaderboard(1, true), entries: [rival, mine(25, 5)] });

    expect(store.getSnapshot().screen).toEqual({
      kind: "waiting",
      sessionOver: true,
      score: { points: 25, rank: 2, of: 2, final: true },
      recapLink: true,
    });
  });

  it("shows the final rank as soon as the final leaderboard arrives, still on the last reveal", async () => {
    const q = question(1, 3);
    const server = serverWith(state({ step: "Revealed", revealed: revealed(q), participant: me(null) }));
    const store = phone(server);
    await settle();

    server.broadcast("LeaderboardUpdated", leaderboard(1, true, 30));

    expect(store.getSnapshot().screen).toMatchObject({ kind: "revealed", score: { points: 30, rank: 1, of: 1, final: true } });
  });
});

describe("the Host control screen", () => {
  it("is loading until it has caught up, then between Sessions with the Participant count, and follows the Session to its end", async () => {
    const q = question(1, 3);
    const server = serverWith();
    const store = hostControl(server, 4);
    expect(store.getSnapshot()).toMatchObject({ stage: { kind: "loading" }, connection: "connecting", late: null });
    await settle();
    expect(store.getSnapshot()).toEqual({
      stage: { kind: "betweenSessions", sessionOver: false },
      participants: 4,
      connection: "live",
      late: null,
      refresh: null,
      serverNow: expect.any(Function),
    });

    server.broadcast("ParticipantCountUpdated", { masterclassId: MASTERCLASS, participants: 5 });
    server.broadcast("QuestionStarted", q);
    expect(store.getSnapshot()).toMatchObject({ stage: { kind: "question", question: q, answered: 0, of: null }, participants: 5 });

    server.broadcast("AnswerCountUpdated", count(q, 3));
    expect(store.getSnapshot().stage).toMatchObject({ kind: "question", answered: 3, of: 5 });

    server.broadcast("QuestionRevealed", revealed(q));
    expect(store.getSnapshot().stage).toEqual({ kind: "revealed", revealed: revealed(q) });

    server.broadcast("SessionEnded", ended(1, null));
    expect(store.getSnapshot().stage).toEqual({ kind: "betweenSessions", sessionOver: true });
  });

  it("has only its two commands", () => {
    const store = createLiveHostControl(MASTERCLASS, 0, serverWith().connect);
    expect(Object.keys(store).toSorted()).toEqual(["getSnapshot", "resume", "start", "startSession", "subscribe"]);
  });
});

/** A Host control screen live on `current`, at `now` on the test day on both clocks, with fake timers. */
async function liveOn(current: CurrentState, now: string) {
  vi.useFakeTimers();
  vi.setSystemTime(at(now));
  const server = serverWith({ ...current, serverNow: `2026-01-15T${now}Z` });
  const store = hostControl(server);
  await vi.advanceTimersByTimeAsync(0);
  return { server, store };
}

/** A time on the test day, ms since the epoch. */
const at = (time: string) => Date.parse(`2026-01-15T${time}Z`);

describe("what is late on the Host control screen", () => {
  // The Question runs 09:00:00 to its deadline 09:00:20; revealed at 09:00:15, its pause ends 09:00:20.

  it("is the Question Reveal, once it has not arrived 5 s after the deadline on the server's clock", async () => {
    const q = question(1, 1);
    // This device's clock is a minute behind the server's.
    vi.useFakeTimers();
    vi.setSystemTime(at("08:59:05"));
    const server = serverWith(state({ step: "Question", question: q, serverNow: "2026-01-15T09:00:05Z" }));
    const store = hostControl(server);
    await vi.advanceTimersByTimeAsync(0);

    await vi.advanceTimersByTimeAsync(19_999);
    expect(store.getSnapshot().late).toBeNull();

    await vi.advanceTimersByTimeAsync(1);
    expect(store.getSnapshot().late).toBe("reveal");
  });

  it("is the next Question, once it has not arrived 5 s after the reveal pause should have ended", async () => {
    const q = question(1, 1);
    const { store } = await liveOn(state({ step: "Revealed", revealed: revealed(q) }), "09:00:15");

    await vi.advanceTimersByTimeAsync(9_999);
    expect(store.getSnapshot().late).toBeNull();

    await vi.advanceTimersByTimeAsync(1);
    expect(store.getSnapshot().late).toBe("next");
  });

  it("is the Session's end after the last Question, the same way", async () => {
    const q = question(1, 3);
    const { store } = await liveOn(state({ step: "Revealed", revealed: { ...revealed(q), lastQuestion: true } }), "09:00:15");

    await vi.advanceTimersByTimeAsync(10_000);

    expect(store.getSnapshot()).toMatchObject({ late: "next", stage: { kind: "revealed", revealed: { lastQuestion: true } } });
  });

  it("is late at once when it connects past the late time", async () => {
    const q = question(1, 1);
    const { store } = await liveOn(state({ step: "Question", question: q }), "09:01:00");

    expect(store.getSnapshot().late).toBe("reveal");
  });

  it("is cleared when what it waited for arrives, and the next step is watched afresh", async () => {
    const q = question(1, 1);
    const { server, store } = await liveOn(state({ step: "Question", question: q }), "09:00:25");
    expect(store.getSnapshot().late).toBe("reveal");

    server.broadcast("QuestionRevealed", { ...revealed(q), serverNow: "2026-01-15T09:00:25Z", pauseEndsAt: "2026-01-15T09:00:30Z" });
    expect(store.getSnapshot().late).toBeNull();

    server.broadcast("QuestionStarted", { ...question(1, 2), startedAt: "2026-01-15T09:00:30Z", deadline: "2026-01-15T09:00:50Z" });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(store.getSnapshot().late).toBeNull();

    server.broadcast("SessionEnded", ended(1, TEST_DOUBLES));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(store.getSnapshot().late).toBeNull();
  });

  it("is not late while reconnecting, which the connection says instead; once live again it is", async () => {
    const q = question(1, 1);
    const { server, store } = await liveOn(state({ step: "Question", question: q }), "09:00:10");

    server.drop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(store.getSnapshot()).toMatchObject({ connection: "reconnecting", late: null });

    server.reconnect();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getSnapshot()).toMatchObject({ connection: "live", late: "reveal" });
  });

  it("is never late between Sessions", async () => {
    const { store } = await liveOn(state({ step: "Ended", ended: ended(1, TEST_DOUBLES) }), "09:05:00");

    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);

    expect(store.getSnapshot().late).toBeNull();
  });
});

describe("rendering the page again", () => {
  it("the Host control screen asks once per Session started, once per Session ended, and once closed", async () => {
    const server = serverWith();
    const store = hostControl(server);
    await settle();
    const asked = refreshes(store);

    server.broadcast("QuestionStarted", question(1, 1));
    server.broadcast("QuestionRevealed", revealed(question(1, 1)));
    server.broadcast("QuestionStarted", question(1, 2));
    expect(asked).toHaveLength(1);

    server.broadcast("SessionEnded", ended(1, TEST_DOUBLES));
    expect(asked).toHaveLength(2);

    server.broadcast("QuestionStarted", question(2, 1));
    expect(asked).toHaveLength(3);

    server.broadcast("MasterclassClosed", { masterclassId: MASTERCLASS });
    expect(asked).toEqual(["session 1", "ended 1", "session 2", "closed"]);
  });

  it("the phone asks only once the Masterclass is closed, also when it was closed while away", async () => {
    const server = serverWith();
    const store = phone(server);
    await settle();
    const asked = refreshes(store);
    server.broadcast("QuestionStarted", question(1, 1));
    expect(asked).toHaveLength(0);

    server.handle("GetCurrentState", () => state({ masterclassStatus: "Closed" }));
    server.drop();
    server.reconnect();
    await settle();
    expect(asked).toHaveLength(1);
  });
});

describe("a Participant's own Recap while the Masterclass is Open", () => {
  it("stays put between Sessions and after one", async () => {
    const server = serverWith();
    const store = recap(server);
    await settle();
    expect(store.getSnapshot().followUp).toBeNull();

    server.broadcast("SessionEnded", { masterclassId: MASTERCLASS, sessionId: 1, endedAt: "2026-01-15T09:05:00Z", nextWorkshop: null });
    expect(store.getSnapshot().followUp).toBeNull();
  });

  it("goes back to play once the next Session has a Question on", async () => {
    const server = serverWith();
    const store = recap(server);
    await settle();

    server.broadcast("QuestionStarted", question(2, 1));

    expect(store.getSnapshot().followUp).toBe("play");
  });

  it("goes back to play when it connects during a Question Reveal", async () => {
    const store = recap(serverWith(state({ step: "Revealed", revealed: revealed(question(2, 1)) })));
    await settle();

    expect(store.getSnapshot().followUp).toBe("play");
  });

  it("renders again once the Masterclass closes", async () => {
    const server = serverWith();
    const store = recap(server);
    await settle();

    server.broadcast("MasterclassClosed", { masterclassId: MASTERCLASS });

    expect(store.getSnapshot().followUp).toBe("refresh");
  });

  it("has no clock: it counts nothing down", async () => {
    const store = recap(serverWith());
    await settle();

    expect(store.getSnapshot()).toEqual({ followUp: null });
    expect(store).not.toHaveProperty("serverNow");
  });
});

const iso = (ms: number) => new Date(ms).toISOString();

/** Whether the phone offers its tiles (only a running Question's screen has them). */
const canAnswer = (store: PhoneStore) => {
  const { screen } = store.getSnapshot();
  return screen.kind === "question" && screen.canAnswer;
};

describe("the phone's clock", () => {
  // A 10 s Question the server starts at 09:00:00, on a phone whose own clock is `skew` ms off the server's.
  const startedAt = Date.parse("2026-01-15T09:00:00Z");
  const tenSeconds = { ...question(1, 1), startedAt: iso(startedAt), deadline: iso(startedAt + 10_000), serverNow: iso(startedAt) };

  it.each([
    ["fast", 3_000],
    ["slow", -3_000],
  ])("locks the tiles when the server's deadline passes, on a phone running 3 s %s (current state)", async (_, skew) => {
    vi.useFakeTimers();
    vi.setSystemTime(startedAt + skew);
    const store = phone(serverWith(state({ step: "Question", question: tenSeconds, participant: me(null), serverNow: iso(startedAt) })));
    await vi.advanceTimersByTimeAsync(0);
    expect(canAnswer(store)).toBe(true);

    await vi.advanceTimersByTimeAsync(9_999);
    expect(canAnswer(store)).toBe(true);
    expect(store.getSnapshot().serverNow()).toBe(startedAt + 9_999);

    await vi.advanceTimersByTimeAsync(1);
    expect(canAnswer(store)).toBe(false);
    expect(store.getSnapshot().screen).toMatchObject({ kind: "question", chosen: null, answerLocked: false, refusal: null });
  });

  it.each([
    ["fast", 3_000],
    ["slow", -3_000],
  ])("locks the tiles when the server's deadline passes, on a phone running 3 s %s (broadcast)", async (_, skew) => {
    vi.useFakeTimers();
    const server = serverWith();
    const store = phone(server);
    await vi.advanceTimersByTimeAsync(0);

    // The Question arrives 200 ms after it started, by the server's clock.
    vi.setSystemTime(startedAt + 200 + skew);
    server.broadcast("QuestionStarted", { ...tenSeconds, serverNow: iso(startedAt + 200) });
    expect(store.getSnapshot().serverNow()).toBe(startedAt + 200);

    await vi.advanceTimersByTimeAsync(9_799);
    expect(canAnswer(store)).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(canAnswer(store)).toBe(false);
  });

  it("offers no tile for a Question whose deadline had already passed when it arrived", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(startedAt);
    const store = phone(serverWith(state({ step: "Question", question: tenSeconds, participant: me(null), serverNow: iso(startedAt + 10_400) })));
    await vi.advanceTimersByTimeAsync(0);

    expect(canAnswer(store)).toBe(false);
  });
});

describe("the phone while not live", () => {
  it("makes no hub call for an Answer and offers no tile, but keeps a locked Answer shown", async () => {
    const q = question(1, 1);
    const server = serverWith(state({ step: "Question", question: q }));
    server.handle("SubmitAnswer", () => ({ result: "Accepted" }));
    const store = phone(server);
    await settle();

    server.drop();
    await store.answer(q.questionId, 1);
    expect(server.calls.some((call) => call.method === "SubmitAnswer")).toBe(false);
    expect(store.getSnapshot().screen).toMatchObject({ chosen: null, canAnswer: false, answerLocked: false, refusal: null });

    server.reconnect();
    await settle();
    await store.answer(q.questionId, 1);
    server.close();
    expect(store.getSnapshot().screen).toMatchObject({ chosen: 1, canAnswer: false, answerLocked: true, refusal: null });
  });
});

describe("the Host control screen's commands", () => {
  it("start a Session through the hub and pass on its problems", async () => {
    const server = serverWith();
    server.handle("StartSession", () => ({ problems: ["A Session is already running."] }));
    const store = hostControl(server);
    await settle();

    const mix = { easy: 2, medium: 2, hard: 1 };
    expect(await store.startSession(3, mix)).toEqual(["A Session is already running."]);
    expect(server.calls.at(-1)).toEqual({ method: "StartSession", args: [MASTERCLASS, 3, mix] });
  });

  it("refuse to start a Session while not live, without calling the hub", async () => {
    const server = serverWith();
    const store = hostControl(server);
    await settle();
    server.drop();

    const problems = await store.startSession(3, { easy: 1, medium: 0, hard: 0 });

    expect(problems).toEqual(["Not connected to live updates yet. Try again in a moment."]);
    expect(server.calls.some((call) => call.method === "StartSession")).toBe(false);
  });

  it("resume the Session and show where it stands", async () => {
    const q = question(1, 2);
    const server = serverWith();
    server.handle("ResumeSession", () => state({ step: "Revealed", revealed: revealed(q) }));
    const store = hostControl(server);
    await settle();

    await store.resume();

    expect(server.calls.at(-1)).toEqual({ method: "ResumeSession", args: [MASTERCLASS] });
    expect(store.getSnapshot().stage).toMatchObject({ kind: "revealed", revealed: { questionId: q.questionId } });
  });

  it("resume, catch up on the server's clock the reply carries, and clear the late notice", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse("2026-01-15T09:00:30Z"));
    const q = question(1, 2);
    const server = serverWith(state({ step: "Question", question: q, serverNow: "2026-01-15T09:00:30Z" }));
    server.handle("ResumeSession", () => state({ step: "Revealed", revealed: { ...revealed(q), pauseEndsAt: "2026-01-15T09:00:36Z" }, serverNow: "2026-01-15T09:00:31Z" }));
    const store = hostControl(server);
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getSnapshot().late).toBe("reveal");

    await store.resume();

    expect(store.getSnapshot()).toMatchObject({ stage: { kind: "revealed" }, late: null });
    expect(store.getSnapshot().serverNow()).toBe(Date.parse("2026-01-15T09:00:31Z"));
  });

  it("refuse to resume while not live, without calling the hub", async () => {
    const server = serverWith();
    server.handle("ResumeSession", () => state());
    const store = hostControl(server);
    await expect(store.resume()).rejects.toThrow("Not connected to live updates yet.");
    await settle();
    server.drop();

    await expect(store.resume()).rejects.toThrow("Not connected to live updates yet.");
    expect(server.calls.some((call) => call.method === "ResumeSession")).toBe(false);
  });
});

const UNIT_TESTS: NextWorkshop = { id: 3, number: 1, title: "Unit tests" };
const TEST_DOUBLES: NextWorkshop = { id: 4, number: 2, title: "Test doubles" };

const ended = (sessionId: number, nextWorkshop: NextWorkshop | null) => ({
  masterclassId: MASTERCLASS,
  sessionId,
  endedAt: "2026-01-15T09:05:00Z",
  nextWorkshop,
});

function projectorScreen(server: FakeServer, initialParticipants = 0): ProjectorScreenStore {
  const store = createLiveProjectorScreen(MASTERCLASS, initialParticipants, server.connect);
  stops.push(store.start());
  return store;
}

/** Each announcement the store makes, in order, as a screen reader would hear the polite status. */
function announcements(store: ProjectorScreenStore) {
  const heard: string[] = [];
  let last = store.getSnapshot().announcement;
  store.subscribe(() => {
    const { announcement } = store.getSnapshot();
    if (announcement !== last && announcement !== "") heard.push(announcement);
    last = announcement;
  });
  return heard;
}

describe("the Projector screen", () => {
  it("is loading until it has caught up, then shows the Join invitation with the first Workshop", async () => {
    const server = serverWith(state({ nextWorkshop: UNIT_TESTS }));
    server.handle("WatchMasterclass", () => ({ participants: 6 }));
    const store = projectorScreen(server, 4);
    expect(store.getSnapshot()).toEqual({
      stage: { kind: "loading" },
      connection: "connecting",
      refresh: null,
      serverNow: expect.any(Function),
      announcement: "",
    });

    await settle();

    expect(store.getSnapshot()).toEqual({
      stage: { kind: "beforeFirstSession", participants: 6, nextWorkshop: UNIT_TESTS },
      connection: "live",
      refresh: null,
      serverNow: expect.any(Function),
      announcement: "Join now. First up: 01 Unit tests",
    });
    expect(server.calls.map((call) => call.method)).toEqual(["WatchMasterclass", "GetCurrentState"]);
  });

  it("has no commands", () => {
    const store = projectorScreen(serverWith());
    expect(Object.keys(store).toSorted()).toEqual(["getSnapshot", "start", "subscribe"]);
  });

  it("follows a Question, its Question Reveal and the Session's end, with the Next Workshop from SessionEnded", async () => {
    const q = question(1, 1);
    const server = serverWith(state({ nextWorkshop: UNIT_TESTS }));
    const store = projectorScreen(server, 5);
    await settle();

    server.broadcast("QuestionStarted", q);
    server.broadcast("AnswerCountUpdated", count(q, 3));
    expect(store.getSnapshot().stage).toEqual({ kind: "question", question: q, answered: 3, of: 5, participants: 5 });

    server.broadcast("QuestionRevealed", revealed(q));
    expect(store.getSnapshot().stage).toEqual({ kind: "revealed", revealed: revealed(q), leaderboard: null, participants: 5 });
    server.broadcast("LeaderboardUpdated", leaderboard(1));
    expect(store.getSnapshot().stage).toMatchObject({ kind: "revealed", leaderboard: leaderboard(1) });

    server.broadcast("SessionEnded", ended(1, TEST_DOUBLES));
    server.broadcast("LeaderboardUpdated", leaderboard(1, true));
    expect(store.getSnapshot().stage).toEqual({
      kind: "betweenSessions",
      leaderboard: leaderboard(1, true),
      nextWorkshop: TEST_DOUBLES,
      participants: 5,
    });
  });

  it("has no Next Workshop after the last Workshop's Session", async () => {
    const server = serverWith(state({ step: "Ended", ended: ended(2, null), leaderboard: leaderboard(2, true), nextWorkshop: null }));
    const store = projectorScreen(server);
    await settle();

    expect(store.getSnapshot().stage).toEqual({ kind: "betweenSessions", leaderboard: leaderboard(2, true), nextWorkshop: null, participants: 0 });
    expect(store.getSnapshot().announcement).toBe("Session over.");
  });

  it("renders the page again only once the Masterclass closes, not for each Session", async () => {
    const server = serverWith();
    const store = projectorScreen(server);
    await settle();
    const asked = refreshes(store);

    server.broadcast("QuestionStarted", question(1, 1));
    server.broadcast("QuestionRevealed", revealed(question(1, 1)));
    server.broadcast("SessionEnded", ended(1, TEST_DOUBLES));
    server.broadcast("QuestionStarted", question(2, 1));
    expect(asked).toEqual([]);

    server.broadcast("MasterclassClosed", { masterclassId: MASTERCLASS });
    expect(asked).toEqual(["closed"]);
  });

  it("renders the page again when it finds the Masterclass closed while it was away", async () => {
    const server = serverWith();
    const store = projectorScreen(server);
    await settle();
    const asked = refreshes(store);

    server.drop();
    server.handle("GetCurrentState", () => state({ masterclassStatus: "Closed", step: "Ended", ended: ended(1, null) }));
    server.reconnect();
    await settle();

    expect(asked).toEqual(["closed"]);
  });

  it("catches up on what it missed after a reconnect", async () => {
    const q = question(1, 2);
    const server = serverWith(state({ nextWorkshop: UNIT_TESTS }));
    const store = projectorScreen(server);
    await settle();

    server.drop();
    expect(store.getSnapshot().connection).toBe("reconnecting");
    server.handle("GetCurrentState", () => state({ step: "Revealed", revealed: revealed(q), leaderboard: leaderboard(1), nextWorkshop: TEST_DOUBLES }));
    server.reconnect();
    await settle();

    expect(store.getSnapshot()).toMatchObject({
      stage: { kind: "revealed", revealed: revealed(q), leaderboard: leaderboard(1) },
      connection: "live",
    });
  });

  it("is never lost: once closed it reads as reconnecting and starts again every 5 s, however long, until it catches up", async () => {
    vi.useFakeTimers();
    const server = serverWith(state({ nextWorkshop: UNIT_TESTS }));
    const store = projectorScreen(server);
    await vi.advanceTimersByTimeAsync(0);
    const seen = new Set<string>();
    store.subscribe(() => seen.add(store.getSnapshot().connection));

    server.close();
    server.failStarts(60);
    await vi.advanceTimersByTimeAsync(5 * 60 * 1000);
    expect(store.getSnapshot().connection).toBe("reconnecting");

    server.handle("GetCurrentState", () => state({ step: "Ended", ended: ended(1, TEST_DOUBLES), leaderboard: leaderboard(1, true) }));
    await vi.advanceTimersByTimeAsync(5000);

    expect(store.getSnapshot()).toMatchObject({ stage: { kind: "betweenSessions", nextWorkshop: TEST_DOUBLES }, connection: "live" });
    expect([...seen].toSorted()).toEqual(["live", "reconnecting"]);
  });

  it("announces each change of state once, never a count", async () => {
    const q = question(1, 3);
    const server = serverWith(state({ nextWorkshop: UNIT_TESTS }));
    const store = projectorScreen(server);
    const heard = announcements(store);
    await settle();

    server.broadcast("ParticipantCountUpdated", { masterclassId: MASTERCLASS, participants: 3 });
    server.broadcast("QuestionStarted", q);
    server.broadcast("AnswerCountUpdated", count(q, 1));
    server.broadcast("AnswerCountUpdated", count(q, 2));
    server.broadcast("QuestionRevealed", revealed(q, 2));
    server.broadcast("LeaderboardUpdated", leaderboard(1));
    server.broadcast("SessionEnded", ended(1, TEST_DOUBLES));
    server.broadcast("LeaderboardUpdated", leaderboard(1, true));

    expect(heard).toEqual([
      "Join now. First up: 01 Unit tests",
      "Question 3 of 3",
      "Correct: B, Assert, act, arrange",
      "Session over. Next Workshop: 02 Test doubles",
    ]);
  });
});
