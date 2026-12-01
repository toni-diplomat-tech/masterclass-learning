import { useEffect, useState, useSyncExternalStore } from "react";
import { connectToQuizHub } from "./signalr-hub";
import { createLivePhone, createLiveProjector, createLiveRecap, type LiveStore } from "./store";
import type { LiveClock, PhoneCommands, PhoneView, ProjectorCommands, ProjectorView, RecapView } from "./types";

// The React side: a store per mounted screen and Masterclass, connected while the screen is mounted.

/** The projector (Host) of an Open Masterclass: its screen, connection and refresh, the server's clock, plus startSession and resume. */
export function useLiveProjector(masterclassId: number, initialParticipants: number): ProjectorView & LiveClock & ProjectorCommands {
  const store = useStore(masterclassId, () => createLiveProjector(masterclassId, initialParticipants, connectToQuizHub));
  const view = useView(store);
  return { ...view, serverNow: store.serverNow, startSession: store.startSession, resume: store.resume };
}

/** A Participant's phone: its screen, connection and refresh, the server's clock, plus answer. */
export function useLivePhone(masterclassId: number): PhoneView & LiveClock & PhoneCommands {
  const store = useStore(masterclassId, () => createLivePhone(masterclassId, connectToQuizHub));
  const view = useView(store);
  return { ...view, serverNow: store.serverNow, answer: store.answer };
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
