import type { TabItem } from "@/components/tabs";
import type { MasterclassStatus } from "./domain";
import type { MasterclassWorkshop } from "./masterclasses";
import { workshopProgress } from "./workshop-progress";

// Runtime-neutral, so the browser and server share it: what a Masterclass page shows for its status.

/** The tabs of a Masterclass page. */
export type MasterclassTab = "overview" | "live" | "results";

/**
 * Where a Masterclass opens from the Masterclasses list: an Open one on Live, where it runs; a Draft or Closed
 * one on Overview.
 */
export function masterclassHref(masterclass: { id: number; status: MasterclassStatus }): string {
  const base = `/host/masterclass/${masterclass.id}`;
  return masterclass.status === "Open" ? `${base}/live` : base;
}

/** The Live tab's query parameter that opens it with the Next Workshop's Difficulty mix unfolded. */
export const START_SESSION_PARAM = "start";

/**
 * Where Start Session on the Overview leads: Live, with the Next Workshop's Difficulty mix already unfolded
 * (the mix form exists only there).
 */
export function startSessionHref(masterclassId: number): string {
  return `/host/masterclass/${masterclassId}/live?${START_SESSION_PARAM}=1`;
}

/** Why a tab does not apply to a Masterclass with this status; nothing when it does. */
const DISABLED: Record<MasterclassStatus, Partial<Record<MasterclassTab, string>>> = {
  Draft: {
    live: "Live opens once the Masterclass is Open.",
    results: "Results come once the Masterclass is Open.",
  },
  Open: {},
  Closed: { live: "The Masterclass is Closed; its Results stay." },
};

/**
 * The tabs of a Masterclass's page, with `current` the one shown: Overview, Live (the Host control screen) and
 * Results. Tabs that do not apply stay, disabled with their reason: Live on a Draft or Closed Masterclass,
 * Results on a Draft. A disabled tab can still be current: Live's address works on a Draft ("Not open yet") and
 * on a Closed Masterclass (its final view). Live has the live dot while the Masterclass is Open.
 */
export function masterclassTabs(masterclass: { id: number; status: MasterclassStatus }, current: MasterclassTab): TabItem[] {
  const base = `/host/masterclass/${masterclass.id}`;
  const tab = (key: MasterclassTab, label: string, href: string): TabItem => {
    const disabled = DISABLED[masterclass.status][key];
    return {
      href,
      label,
      ...(key === current && { current: true }),
      ...(disabled !== undefined && { disabled }),
      ...(key === "live" && masterclass.status === "Open" && { live: true }),
    };
  };
  return [tab("overview", "Overview", base), tab("live", "Live", `${base}/live`), tab("results", "Results", `${base}/results`)];
}

/** A page action on a Masterclass. */
export type MasterclassAction = "open" | "close" | "delete";

/**
 * The page actions a Masterclass with this status offers, in order: Open Masterclass on a Draft, Close
 * Masterclass on an Open one, and Delete Masterclass (last) on a Draft or Closed one.
 */
export function masterclassActions(status: MasterclassStatus): MasterclassAction[] {
  switch (status) {
    case "Draft":
      return ["open", "delete"];
    case "Open":
      return ["close"];
    case "Closed":
      return ["delete"];
  }
}

/**
 * A Workshop's step on a Masterclass's Overview: `done` (its Session ended), `running` (its Session runs now),
 * `next` (the Next Workshop), `locked` (its turn comes later) or `missed` (the Masterclass Closed before its
 * Session ran).
 */
export type OverviewStep = "done" | "running" | "next" | "locked" | "missed";

/** The step in words, beside its mark. */
export const OVERVIEW_STEP_LABELS: Record<OverviewStep, string> = {
  done: "Session ended",
  running: "Session running",
  next: "Next Workshop",
  locked: "Locked",
  missed: "No Session",
};

/** What the Overview reads of a Masterclass to place its Workshops. */
export type MasterclassProgress = {
  status: MasterclassStatus;
  workshops: MasterclassWorkshop[];
  nextWorkshopId: number | null;
  workshopIdsWithSession: number[];
  runningWorkshopId: number | null;
};

/**
 * The Workshops of the Masterclass (the backend's list: those with a Session plus the current ones, or once
 * Closed the ones current when it closed) in Course order, each with its step on the Overview: as
 * `workshopProgress()`, but the Workshop whose Session runs is `running`, and once the Masterclass is Closed the
 * Workshops without a Session are `missed` (no Next Workshop any more).
 */
export function overviewSteps(masterclass: MasterclassProgress): { workshop: MasterclassWorkshop; step: OverviewStep }[] {
  return workshopProgress(masterclass.workshops, masterclass.nextWorkshopId, masterclass.workshopIdsWithSession).map(({ workshop, step }) => {
    if (workshop.id === masterclass.runningWorkshopId) return { workshop, step: "running" };
    if (masterclass.status === "Closed" && step !== "done") return { workshop, step: "missed" };
    return { workshop, step };
  });
}

/**
 * Sessions held (a running one counts) of the Workshops of the Masterclass, as the Masterclasses list's
 * segments and the Overview's Sessions tile show them ("5 / 7"). Which Workshops count is the backend's rule.
 */
export function sessionCount(masterclass: { workshopIdsWithSession: number[]; workshops: readonly unknown[] }): { held: number; of: number } {
  return { held: masterclass.workshopIdsWithSession.length, of: masterclass.workshops.length };
}
