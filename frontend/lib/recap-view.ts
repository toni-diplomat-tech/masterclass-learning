import type { MasterclassStatus } from "./domain";
import type { LiveView } from "./live-masterclass";
import type { RecapWorkshop } from "./recaps";

// What the Recap page says around its Workshops. Framework-free, so it is testable without a DOM.

/**
 * The notice for a Recap with no Workshops. While the Masterclass is Open, Workshops are still to come;
 * once it is closed, the Recap is final.
 */
export function emptyRecapNotice(status: MasterclassStatus): string {
  return status === "Closed"
    ? "This Masterclass is closed and has no Workshops to recap."
    : "Nothing here yet. Each Workshop appears once its Session has ended.";
}

/**
 * The line introducing a Workshop's Lessons to revisit; null for a Perfect score, which has none. A Not
 * attended Workshop reads the same whether the Participant joined after its Session or it never ran.
 */
export function lessonsIntro(workshop: RecapWorkshop): string | null {
  switch (workshop.outcome) {
    case "PerfectScore":
      return null;
    case "MissedQuestions":
      return "Lessons to revisit:";
    case "NotAttended":
      return workshop.lessons.length > 0
        ? "Not attended. These are the Workshop's Lessons to revisit:"
        : "Not attended. This Workshop has no Lessons to revisit.";
  }
}

/**
 * Where a Participant's own Recap goes while their Masterclass is Masterclass Open: "play" once the next
 * Session has a Question on (running or revealed), so they can answer it; "refresh" once the Masterclass
 * closes, so the Recap shows its final Workshops; null to stay and read.
 */
export function recapFollowUp({ session, closed }: Pick<LiveView, "session" | "closed">): "play" | "refresh" | null {
  if (closed) return "refresh";
  return session.step === "question" || session.step === "revealed" ? "play" : null;
}
