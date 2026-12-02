// PROTOTYPE, throwaway (branch prototype/back-office). Never merge to main.
// Question: what should the back office shell, the Masterclasses list with its New Masterclass flow, and a
// Masterclass page with Overview / Live / Results tabs look like?
// Three structurally different variants via ?variant=A|B|C; ?accent=red|amber|blue is independent of them.
// Verdict: D (the default): A's shell, list and drawer, B's run sheet inside the Live tab, red accent.
// All data is in memory: no backend, reload resets it. Live and Results contents are sketches only.
import { Suspense } from "react";
import { BackOfficePrototype } from "./prototype";

export default function Page() {
  return (
    <Suspense>
      <BackOfficePrototype />
    </Suspense>
  );
}
