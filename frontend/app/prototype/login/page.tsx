// PROTOTYPE, throwaway (branch prototype/courses-and-login). Never merge to main.
// Question: how should the Host login match the decided back office?
// Three variants via ?variant=A|B|C: A, today's brand panel beside the form; B, one centred column; C, the form as a
// slim bar over an empty back office. Verdict: D (the default), see prototype.tsx.
// Scenarios (purple bar): ?state=. The password is "host"; anything else is wrong.
import { Suspense } from "react";
import { LoginPrototype } from "./prototype";

export default function Page() {
  return (
    <Suspense>
      <LoginPrototype />
    </Suspense>
  );
}
