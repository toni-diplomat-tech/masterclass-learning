import { useEffect, useState, useSyncExternalStore } from "react";
import { connectToQuizHub } from "./signalr-hub";
import { createLiveHostControl, createLivePhone, createLiveProjectorScreen, createLiveRecap, type LiveStore } from "./store";
import type { HostControlCommands, HostControlView, PhoneCommands, PhoneView, ProjectorScreenView, RecapView } from "./types";

// The React side: a store per mounted screen and Masterclass, connected while the screen is mounted.

/**
 * The Host control screen of an Open Masterclass: its stage, Participant count, connection (never lost), what
 * is late, when to render the page again and the server's clock, plus startSession and resume.
 */
export function useLiveHostControl(masterclassId: number, initialParticipants: number): HostControlView & HostControlCommands {
  const store = useStore(masterclassId, () => createLiveHostControl(masterclassId, initialParticipants, connectRetryingForever));
  const view = useView(store);
  return { ...view, startSession: store.startSession, resume: store.resume };
}

/**
 * The Projector screen of an Open Masterclass: its stage, connection (never lost), when to render the page
 * again (once closed), the server's clock and the line to announce. No commands.
 */
export function useLiveProjectorScreen(masterclassId: number, initialParticipants: number): ProjectorScreenView {
  return useView(useStore(masterclassId, () => createLiveProjectorScreen(masterclassId, initialParticipants, connectRetryingForever)));
}

// The two Host screens never give up reconnecting.
const connectRetryingForever = () => connectToQuizHub({ retryForever: true });

/** A Participant's phone: its screen, connection, refresh and the server's clock, plus answer. */
export function useLivePhone(masterclassId: number): PhoneView & PhoneCommands {
  const store = useStore(masterclassId, () => createLivePhone(masterclassId, connectToQuizHub));
  const view = useView(store);
  return { ...view, answer: store.answer };
}

/** A Participant's own Recap while their Masterclass is Open: when to go back to play, or render again. */
export function useLiveRecap(masterclassId: number): RecapView {
  return useView(useStore(masterclassId, () => createLiveRecap(masterclassId, connectToQuizHub)));
}

// One store per Masterclass: a new one (fresh state, new connection) if the Masterclass changes. Later
// changes to the starting values (e.g. initialParticipants after a refresh) don't reset a running screen.
function useStore<Store extends LiveStore<unknown, object>>(masterclassId: number, create: () => Store): Store {
  const [held, setHeld] = useState(() => ({ masterclassId, store: create() }));
  let { store } = held;
  if (held.masterclassId !== masterclassId) {
    store = create();
    setHeld({ masterclassId, store });
  }
  useEffect(() => store.start(), [store]);
  return store;
}

function useView<View>(store: LiveStore<View, object>): View {
  // The first render on the server and in the browser shows the initial state (waiting, connecting).
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
