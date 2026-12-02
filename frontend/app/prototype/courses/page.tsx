// PROTOTYPE, throwaway (branch prototype/courses-and-login). Never merge to main.
// Question: what should the Courses page and the Import file flow look like, phone to desktop?
// Three variants inside the decided shell (../back-office, variant D), via ?variant=A|B|C:
//   A: dense table, a page per Course, Import in a drawer.
//   B: every Course in full on one page, Import as a panel on top (as today, done properly).
//   C: Courses and the chosen Course side by side, a Workshop x Difficulty matrix, Import as a page of its own.
// Verdict: D (the default), see variants.tsx. In memory: no backend, reload resets it.
// Scenarios (purple bar): ?data= and ?file=. The login screen is at /prototype/login.
import { Suspense } from "react";
import { CoursesPrototype } from "./prototype";

export default function Page() {
  return (
    <Suspense>
      <CoursesPrototype />
    </Suspense>
  );
}
