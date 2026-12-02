import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr";
import type { Hub } from "./hub";

// The real Hub: the backend's SignalR hub (QuizHub). It is reached on the site's own origin, so the
// browser's cookies go along: Caddy routes /hubs/* to the backend in production, and next.config.ts
// rewrites it to BACKEND_URL everywhere else.
const QUIZ_HUB_PATH = "/hubs/quiz";

/** After this long reconnecting, it gives up and the connection closes (the screen shows it as lost). */
const GIVE_UP_AFTER_MS = 2 * 60 * 1000;

/** The longest wait between two reconnect attempts. */
const MAX_RETRY_DELAY_MS = 10000;

/**
 * A new, not yet started connection that reconnects by itself: for about 2 minutes, or, with
 * `retryForever` (the Projector screen), for as long as it is open.
 */
export function connectToQuizHub({ retryForever = false }: { retryForever?: boolean } = {}): Hub {
  const connection = new HubConnectionBuilder()
    .withUrl(QUIZ_HUB_PATH, { withCredentials: true })
    .withAutomaticReconnect({
      nextRetryDelayInMilliseconds: (retry) =>
        !retryForever && retry.elapsedMilliseconds >= GIVE_UP_AFTER_MS
          ? null
          : Math.min(1000 * 2 ** retry.previousRetryCount, MAX_RETRY_DELAY_MS),
    })
    .configureLogging(LogLevel.Warning)
    .build();

  return {
    on: (event, handler) => connection.on(event, handler),
    invoke: (method, ...args) => connection.invoke(method, ...args),
    start: () => connection.start(),
    stop: () => connection.stop(),
    onReconnecting: (callback) => connection.onreconnecting(() => callback()),
    onReconnected: (callback) => connection.onreconnected(() => callback()),
    onClose: (callback) => connection.onclose(() => callback()),
  };
}
