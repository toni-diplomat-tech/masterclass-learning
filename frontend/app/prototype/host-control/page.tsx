// PROTOTYPE, throwaway (branch prototype/host-control-screen). Never merge to main.
// Question: what should the Host control screen (the Live tab) look like and how should it behave, phone to desktop?
// Three variants of the Live tab inside the decided shell (../back-office, variant D), via ?variant=A|B|C.
// Verdict: D (the default): A from lg up, B's deck and strips below it, Close Masterclass in the page header.
// The run sheet beside the grid is decided; they disagree about where the controls, the running Question and the
// Difficulty mix live, and about the phone layout. A simulated Masterclass, in memory: reload resets it.
import { Suspense } from "react";
import { HostControlPrototype } from "./prototype";

export default function Page() {
  return (
    <Suspense>
      <HostControlPrototype />
    </Suspense>
  );
}
