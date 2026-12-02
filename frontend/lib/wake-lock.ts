// Keeps a screen from sleeping during a talk: the Projector screen of an Open Masterclass asks for a screen
// wake lock, silently. The browser drops the lock whenever the page is hidden, so it is asked for again each
// time the page becomes visible. No support or a refusal shows nothing: the screen may sleep, as any page.

/** The part of a granted lock this uses (`WakeLockSentinel`). */
type Lock = { release(): Promise<void> };

/** Where the lock comes from: `navigator` and `document` in a browser, fakes in tests. */
export type WakeLockHost = {
  navigator: { wakeLock?: { request(type: "screen"): Promise<Lock> } };
  document: Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">;
};

/** Keeps the screen awake while the page is visible, until the returned stop releases the lock. */
export function keepScreenAwake({ navigator, document }: WakeLockHost): () => void {
  const wakeLock = navigator.wakeLock;
  if (!wakeLock) return () => {};
  let stopped = false;
  let lock: Lock | null = null;

  const ask = () => {
    if (stopped || document.visibilityState !== "visible") return;
    wakeLock.request("screen").then(
      (granted) => {
        // Stopped while asking: give back what came too late.
        if (stopped) {
          void granted.release().catch(() => {});
          return;
        }
        // The browser released the previous lock when the page was hidden; releasing it again is harmless.
        void lock?.release().catch(() => {});
        lock = granted;
      },
      () => {},
    );
  };

  document.addEventListener("visibilitychange", ask);
  ask();

  return () => {
    stopped = true;
    document.removeEventListener("visibilitychange", ask);
    void lock?.release().catch(() => {});
    lock = null;
  };
}
