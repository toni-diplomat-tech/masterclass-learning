// The live Masterclass, browser-side: given a Masterclass and a role (the Host control screen, the read-only
// Projector screen or a Participant's phone), it owns the connection to the Quiz hub, every subscription, the resync after each
// (re)connect, merging what arrives out of order, close detection, the wire → domain mapping and what each
// screen shows (screen.ts), and the server's clock (corrected for this device's offset from it). Screens get a
// screen to render with its copy, the connection, when to render the page again, the server's time now
// (not the Recap, which counts nothing down) and the role's commands; they never see the hub, its method or
// event names, or wire types.
//
// This file is the module's interface; everything else in the folder is private to it.

export { useLiveHostControl, useLivePhone, useLiveProjectorScreen, useLiveRecap } from "./use-live-masterclass";
export {
  createLiveHostControl,
  createLivePhone,
  createLiveProjectorScreen,
  createLiveRecap,
  type HostControlStore,
  type LiveStore,
  type PhoneStore,
  type ProjectorScreenStore,
  type RecapStore,
} from "./store";
export type { ConnectToHub } from "./hub";
export type {
  AnswerCount,
  Connection,
  HostControlCommands,
  HostControlStage,
  HostControlView,
  HostScreenConnection,
  Late,
  LeaderboardEntry,
  LiveView,
  NextWorkshop,
  PhoneCommands,
  PhoneScreen,
  PhoneView,
  ProjectorScreenView,
  ProjectorStage,
  QuestionPlace,
  QuestionRevealed,
  QuestionStarted,
  RecapView,
  Score,
  SessionEnded,
  SessionLeaderboard,
} from "./types";
