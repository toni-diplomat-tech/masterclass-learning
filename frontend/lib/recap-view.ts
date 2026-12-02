import type { MasterclassStatus } from "./domain";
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
 * attended Workshop reads the same whether the Participant joined after its Session or it never ran. A
 * Participant who joined during the Session and answered every Question after Correct has no Lessons
 * either, but no Perfect score: the line says why.
 */
export function lessonsIntro(workshop: RecapWorkshop): string | null {
  switch (workshop.outcome) {
    case "PerfectScore":
      return null;
    case "MissedQuestions":
      return "Lessons to revisit:";
    case "JoinedLate":
      return "You joined during this Session, and every Question you answered was Correct.";
    case "NotAttended":
      return workshop.lessons.length > 0
        ? "Not attended. These are the Workshop's Lessons to revisit:"
        : "Not attended. This Workshop has no Lessons to revisit.";
  }
}

