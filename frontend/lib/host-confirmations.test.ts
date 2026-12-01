import { describe, expect, it } from "vitest";
import { deleteMasterclassConfirmation } from "./host-confirmations";

describe("confirming a delete", () => {
  it("warns that a Masterclass with Results takes its Results and Recaps with it", () => {
    expect(deleteMasterclassConfirmation("QA team 2026", true)).toEqual({
      question: 'Delete "QA team 2026"?',
      consequence: "Its Results and every Participant's Recap are deleted too. This can't be undone.",
    });
  });

  it("only warns that a Draft's delete is final", () => {
    expect(deleteMasterclassConfirmation("QA team 2026", false)).toEqual({
      question: 'Delete "QA team 2026"?',
      consequence: "This can't be undone.",
    });
  });
});
