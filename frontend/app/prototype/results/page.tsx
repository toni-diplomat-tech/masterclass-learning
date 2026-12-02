// PROTOTYPE, throwaway (branch prototype/results-tab). Never merge to main.
// Question (#87): what should the Results tab and its Participant, Session and Question drill-downs look like,
// phone to desktop, in the back office shell? The content is settled in #81, the colours and primitives in #85.
// Three variants via ?variant=A|B|C (stacked rows / side by side / one table and master-detail).
// Verdict: D (the default): see the resolution on #87.
// ?scenario= switches the data, ?steps=top tries other heat thresholds. All in memory, no backend.
import { Suspense } from "react";
import { ResultsPrototype } from "./prototype";

export default function Page() {
  return (
    <Suspense>
      <ResultsPrototype />
    </Suspense>
  );
}
