// The questions the Host is asked before a destructive action, and what it does that can't be undone.

export type Confirmation = { question: string; consequence: string };

export const CLOSE_MASTERCLASS: Confirmation = {
  question: "Close the Masterclass?",
  consequence: "Nobody can join and no more Sessions run; Workshops whose Session hasn't run show as Not attended in every Recap.",
};

/** Deleting a Closed Masterclass also deletes its Results and every Participant's Recap. */
export function deleteMasterclassConfirmation(name: string, hasResults: boolean): Confirmation {
  return {
    question: `Delete "${name}"?`,
    consequence: hasResults ? "Its Results and every Participant's Recap are deleted too. This can't be undone." : "This can't be undone.",
  };
}
