import type { DifficultyCounts } from "@/lib/domain";
import type { ConnectToHub, CurrentState, Hub, HubEvent, HubEvents, ServerTime } from "./hub";
import {
  newerLeaderboard,
  newerSession,
  restoredAnswer,
  shownQuestionId,
  shownSessionId,
  withCount,
  type Answer,
} from "./merge";
import { phoneScreen, projectorAnnouncement, projectorRefresh, projectorScreen, projectorStage, recapFollowUp, type Shown } from "./screen";
import type {
  Connection,
  LiveSession,
  NextWorkshop,
  PhoneCommands,
  PhoneView,
  ProjectorCommands,
  ProjectorScreenView,
  ProjectorView,
  RecapView,
  SessionLeaderboard,
} from "./types";

// The framework-free core: one live Masterclass screen's state, kept up to date over a Hub.

/** A live screen's store: plain state to render (subscribe/getSnapshot) and the role's commands. */
export type LiveStore<View, Commands> = Commands & {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => View;
  /**
   * Connects and follows the Masterclass until the returned function is called, retrying the first
   * connect and resyncing after every reconnect. Can be called again after stopping (a new connection).
   */
  start: () => () => void;
};

export type ProjectorStore = LiveStore<ProjectorView, ProjectorCommands>;
export type PhoneStore = LiveStore<PhoneView, PhoneCommands>;
export type RecapStore = LiveStore<RecapView, object>;
export type ProjectorScreenStore = LiveStore<ProjectorScreenView, object>;

export const NOT_CONNECTED = "Not connected to live updates yet. Try again in a moment.";

/** How long to wait before retrying a first connect or a resync that failed, or (the phone) a lost connection. */
const RETRY_MS = 5000;

/**
 * `projector`: today's Host live screen, with commands; it gives up once the connection closes for good.
 * `projectorScreen`: the read-only Projector screen, which never gives up. `phone`: a Participant's.
 */
type Role = "projector" | "projectorScreen" | "phone";

type State = {
  session: LiveSession;
  leaderboard: SessionLeaderboard | null;
  connection: Connection;
  closed: boolean;
  participants: number;
  participantId: number | null;
  answer: Answer | null;
  /** The running Question whose deadline has passed on the server's clock (its tiles lock); null: none yet. */
  timeUpQuestionId: number | null;
  /** The Next Workshop, from the latest current state (before any Session it is the first). */
  nextWorkshop: NextWorkshop | null;
  /** Whether a current state has arrived since the store was made. */
  caughtUp: boolean;
};

/** The projector (Host) of an Open Masterclass, starting from the Participant count the page had. */
export function createLiveProjector(masterclassId: number, initialParticipants: number, connect: ConnectToHub): ProjectorStore {
  const core = createCore("projector", masterclassId, initialParticipants, connect, (state, serverNow) => ({
    screen: projectorScreen(shownOf(state), state.participants),
    connection: state.connection,
    refresh: projectorRefresh(state.session, state.closed),
    serverNow,
  }));
  return { subscribe: core.subscribe, getSnapshot: core.getSnapshot, start: core.start, startSession: core.startSession, resume: core.resume };
}

/**
 * The Projector screen of an Open Masterclass, starting from the Participant count the page had: read-only,
 * it follows the Masterclass and keeps trying to reconnect for as long as it is open, so it is never lost.
 * Its page renders again only once the Masterclass is closed.
 */
export function createLiveProjectorScreen(masterclassId: number, initialParticipants: number, connect: ConnectToHub): ProjectorScreenStore {
  const core = createCore("projectorScreen", masterclassId, initialParticipants, connect, (state, serverNow): ProjectorScreenView => {
    const stage = projectorStage(shownOf(state), state.caughtUp, state.participants, state.nextWorkshop);
    return {
      stage,
      // Never lost: a closed connection is started again, as reconnecting.
      connection: state.connection === "lost" ? "reconnecting" : state.connection,
      refresh: state.closed ? "closed" : null,
      serverNow,
      announcement: projectorAnnouncement(stage),
    };
  });
  return { subscribe: core.subscribe, getSnapshot: core.getSnapshot, start: core.start };
}

/** A Participant's phone (the hub knows them by their cookie). */
export function createLivePhone(masterclassId: number, connect: ConnectToHub): PhoneStore {
  const core = createCore("phone", masterclassId, 0, connect, (state, serverNow) => {
    const questionId = shownQuestionId(state.session);
    const answer = questionId !== null && state.answer?.questionId === questionId ? state.answer : null;
    return {
      screen: phoneScreen(shownOf(state), answer, state.participantId),
      connection: state.connection,
      refresh: state.closed ? "closed" : null,
      serverNow,
    };
  });
  return { subscribe: core.subscribe, getSnapshot: core.getSnapshot, start: core.start, answer: core.answer };
}

/** A Participant's own Recap, following their Open Masterclass to know when to leave it. */
export function createLiveRecap(masterclassId: number, connect: ConnectToHub): RecapStore {
  const core = createCore("phone", masterclassId, 0, connect, (state) => ({ followUp: recapFollowUp(state.session, state.closed) }));
  return { subscribe: core.subscribe, getSnapshot: core.getSnapshot, start: core.start };
}

/** Where the screen stands, for screen.ts. */
function shownOf(state: State): Shown {
  const sessionId = shownSessionId(state.session);
  return {
    session: state.session,
    // Only the shown Session's: one from an earlier Session is stale.
    leaderboard: state.leaderboard !== null && state.leaderboard.sessionId === sessionId ? state.leaderboard : null,
    live: state.connection === "live",
    timeUp: state.session.step === "question" && state.timeUpQuestionId === state.session.question.questionId,
  };
}

/** Whether a message carries the server's time. */
function hasServerTime(message: object): message is ServerTime {
  return "serverNow" in message && typeof message.serverNow === "string";
}

function createCore<View>(
  role: Role,
  masterclassId: number,
  initialParticipants: number,
  connect: ConnectToHub,
  view: (state: State, serverNow: () => number) => View,
) {
  let state: State = {
    session: { step: "waiting" },
    leaderboard: null,
    connection: "connecting",
    closed: false,
    participants: initialParticipants,
    participantId: null,
    answer: null,
    timeUpQuestionId: null,
    nextWorkshop: null,
    caughtUp: false,
  };
  /** The server's clock minus this device's, from the latest message carrying the server's time. */
  let offsetMs = 0;
  const serverNow = () => Date.now() + offsetMs;
  let snapshot = view(state, serverNow);
  const listeners = new Set<() => void>();
  /** The connection of the current start; null while stopped. */
  let hub: Hub | null = null;
  /** Fires at the running Question's deadline, on the server's clock. */
  let deadline: ReturnType<typeof setTimeout> | undefined;

  const update = (change: (state: State) => Partial<State>) => {
    const patch = change(state);
    const keys = Object.keys(patch) as (keyof State)[];
    if (keys.some((key) => patch[key] !== state[key])) {
      state = { ...state, ...patch };
      snapshot = view(state, serverNow);
      for (const listener of listeners) listener();
    }
    // Also when only the clock moved: the deadline is on the server's clock.
    watchDeadline();
  };

  /**
   * What a message from the hub changes, applied after re-measuring the clock offset when the message
   * carries the server's time (a started or revealed Question, a current state).
   */
  const receive = (message: object, change: (state: State) => Partial<State>) => {
    if (hasServerTime(message)) offsetMs = Date.parse(message.serverNow) - Date.now();
    update(change);
  };

  // Marks the running Question's time up once its deadline passes on the server's clock: the one owner of
  // the phone's lock on its tiles. Only a convenience: the server still decides whether an Answer was in time.
  const watchDeadline = () => {
    clearTimeout(deadline);
    const { session } = state;
    if (session.step !== "question" || state.timeUpQuestionId === session.question.questionId) return;
    const { questionId } = session.question;
    const left = Date.parse(session.question.deadline) - serverNow();
    if (left <= 0) update(() => ({ timeUpQuestionId: questionId }));
    else deadline = setTimeout(() => update(() => ({ timeUpQuestionId: questionId })), left);
  };

  // Where the screen stands after a current state: GetCurrentState's reply (on every connect and
  // reconnect) or ResumeSession's.
  const merge = (current: CurrentState) =>
    receive(current, (shown) => {
      const own = current.participant?.answer;
      return {
        // Closed while this screen was away (it missed the MasterclassClosed broadcast).
        closed: shown.closed || current.masterclassStatus === "Closed",
        leaderboard: newerLeaderboard(shown.leaderboard, current.leaderboard),
        session: newerSession(shown.session, current),
        nextWorkshop: current.nextWorkshop,
        caughtUp: true,
        ...(role === "phone" && {
          participantId: current.participant?.participantId ?? null,
          answer: own ? restoredAnswer(shown.answer, own) : shown.answer,
        }),
      };
    });

  const start = () => {
    const connection = connect();
    hub = connection;
    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    /** Settles once the latest start of this connection has (succeeded or failed). */
    let starting: Promise<unknown> = Promise.resolve();
    // Ignores whatever a stopped connection still reports.
    const current = () => !stopped && hub === connection;

    // What a broadcast to this Masterclass changes, while this connection is current.
    const on = <E extends HubEvent>(event: E, change: (message: HubEvents[E], shown: State) => Partial<State>) =>
      connection.on(event, (message) => {
        if (current() && message.masterclassId === masterclassId) receive(message, (shown) => change(message, shown));
      });

    // Handlers go on before the connection starts, so no broadcast slips past between start and follow.
    on("QuestionStarted", (question) => ({ session: { step: "question", question, count: null } }));
    on("AnswerCountUpdated", (count, shown) => ({ session: withCount(shown.session, count) }));
    on("QuestionRevealed", (revealed) => ({ session: { step: "revealed", revealed } }));
    on("SessionEnded", (ended) => ({ session: { step: "ended", ended } }));
    on("LeaderboardUpdated", (leaderboard) => ({ leaderboard }));
    on("MasterclassClosed", () => ({ closed: true }));
    const watches = role !== "phone";
    if (watches) {
      // The count only grows; an update that overtook a later one must not lower it.
      on("ParticipantCountUpdated", ({ participants }, shown) => ({ participants: Math.max(shown.participants, participants) }));
    }

    // Follows the Masterclass and catches up on what was missed: SignalR doesn't replay broadcasts.
    const follow = async () => {
      if (watches) {
        const watched = await connection.invoke("WatchMasterclass", masterclassId);
        if (watched && current()) update((shown) => ({ participants: Math.max(shown.participants, watched.participants) }));
      }
      const reply = await connection.invoke("GetCurrentState", masterclassId);
      if (reply && current()) merge(reply);
    };
    // Counts as connected only once caught up; a failed catch-up is retried until it succeeds or stops.
    const resync = (): Promise<void> => {
      clearTimeout(retry);
      return follow()
        .then(() => {
          if (current()) update(() => ({ connection: "live" }));
        })
        .catch(() => {
          if (current()) retry = setTimeout(() => void resync(), RETRY_MS);
        });
    };
    const lost = (link: Connection) => () => {
      if (current()) update(() => ({ connection: link }));
    };

    connection.onReconnecting(lost("reconnecting"));
    connection.onReconnected(() => void resync());
    connection.onClose(() => {
      // Closed for good: today's projector has a Host to reload it; the phone keeps trying on its own,
      // staying lost; the Projector screen keeps trying too, as reconnecting (it faces a room, not a person).
      lost(role === "projectorScreen" ? "reconnecting" : "lost")();
      if (role !== "projector" && current()) retry = setTimeout(() => void connectNow(), RETRY_MS);
    });

    // Automatic reconnects don't cover the first start, so it is retried here.
    const connectNow = (): Promise<void> => {
      const attempt = connection.start();
      starting = attempt.catch(() => {});
      return attempt
        .then(() => (current() ? resync() : undefined))
        .catch(() => {
          if (current()) retry = setTimeout(() => void connectNow(), RETRY_MS);
        });
    };
    void connectNow();
    watchDeadline();

    return () => {
      stopped = true;
      clearTimeout(retry);
      clearTimeout(deadline);
      if (hub === connection) {
        hub = null;
        update(() => ({ connection: "connecting" }));
      }
      // Not in the middle of its start: that would abort it, which SignalR logs as an error (React's Strict
      // Mode stops every live screen right after its first start in development). A start that finishes
      // after this stop changes nothing: it is no longer current.
      void starting.then(() => connection.stop());
    };
  };

  const startSession = async (workshopId: number, mix: DifficultyCounts): Promise<string[]> => {
    if (!hub || state.connection !== "live") return [NOT_CONNECTED];
    const reply = await hub.invoke("StartSession", masterclassId, workshopId, mix);
    return reply.problems;
  };

  const resume = async (): Promise<void> => {
    if (!hub) throw new Error("Not connected");
    const reply = await hub.invoke("ResumeSession", masterclassId);
    if (reply) merge(reply);
  };

  const answer = async (questionId: number, option: number): Promise<void> => {
    if (!hub || state.connection !== "live") return;
    const base = { questionId, option, result: null, outcome: null };
    update(() => ({ answer: { ...base, status: "sending" } }));
    try {
      const { result } = await hub.invoke("SubmitAnswer", questionId, option);
      const locked = result === "Accepted" || result === "AlreadyAnswered";
      update(() => ({ answer: { ...base, status: locked ? "locked" : "refused", result } }));
    } catch {
      // Not delivered (e.g. reconnecting): let them tap again.
      update(() => ({ answer: null }));
    }
  };

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    start,
    startSession,
    resume,
    answer,
  };
}
