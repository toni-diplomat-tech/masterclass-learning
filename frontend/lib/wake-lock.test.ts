import { describe, expect, it } from "vitest";
import { keepScreenAwake, type WakeLockHost } from "./wake-lock";

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** A browser page with a wake lock that grants (or refuses) every request, and counts what is held. */
function page({ refuse = false, visible = true } = {}) {
  const listeners = new Set<() => void>();
  const shown: DocumentVisibilityState = visible ? "visible" : "hidden";
  const state = { visibility: shown, requests: 0, held: 0 };
  /** The locks granted and not released yet, by the page or by the browser. */
  const locks = new Set<object>();
  const host: WakeLockHost = {
    navigator: {
      wakeLock: {
        request: async () => {
          state.requests++;
          if (refuse) throw new DOMException("Not allowed", "NotAllowedError");
          const lock = {
            release: async () => {
              locks.delete(lock);
              state.held = locks.size;
            },
          };
          locks.add(lock);
          state.held = locks.size;
          return lock;
        },
      },
    },
    document: {
      get visibilityState() {
        return state.visibility;
      },
      addEventListener: (_: string, listener: () => void) => void listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => void listeners.delete(listener),
    } as WakeLockHost["document"],
  };
  const show = (visibility: DocumentVisibilityState) => {
    state.visibility = visibility;
    // The browser lets go of the lock when the page is hidden.
    if (visibility === "hidden") {
      locks.clear();
      state.held = 0;
    }
    for (const listener of listeners) listener();
  };
  return { host, state, show, listeners };
}

describe("keeping the screen awake", () => {
  it("asks for a screen lock while the page is visible and releases it once stopped", async () => {
    const { host, state, listeners } = page();
    const stop = keepScreenAwake(host);
    await settle();
    expect(state).toMatchObject({ requests: 1, held: 1 });
    stop();
    await settle();
    expect(state.held).toBe(0);
    expect(listeners.size).toBe(0);
  });

  it("asks again each time the page becomes visible, not while it is hidden", async () => {
    const { host, state, show } = page({ visible: false });
    const stop = keepScreenAwake(host);
    await settle();
    expect(state.requests).toBe(0);
    show("visible");
    await settle();
    show("hidden");
    await settle();
    show("visible");
    await settle();
    expect(state).toMatchObject({ requests: 2, held: 1 });
    stop();
  });

  it("gives back a lock granted after it stopped", async () => {
    const { host, state } = page();
    const stop = keepScreenAwake(host);
    stop();
    await settle();
    expect(state).toMatchObject({ requests: 1, held: 0 });
  });

  it("says nothing when the lock is refused or not supported", async () => {
    const refused = page({ refuse: true });
    const stop = keepScreenAwake(refused.host);
    await settle();
    expect(refused.state).toMatchObject({ requests: 1, held: 0 });
    stop();

    const unsupported = page();
    const stopUnsupported = keepScreenAwake({ ...unsupported.host, navigator: {} });
    unsupported.show("visible");
    await settle();
    expect(unsupported.state.requests).toBe(0);
    stopUnsupported();
  });
});
