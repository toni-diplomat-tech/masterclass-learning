import { Suspense } from "react";
import { ConsoleShell } from "./console-shell";
import { OpenNow } from "./open-now";

// The Host console (back office and Results): a sidebar of its own, unlike the Participant screens, and the
// page's one `<main>`. Its root declares the console surface, so the sidebar, the pages and their dialogs get
// the console's sizes, type and shapes. Only "Open now" reads the backend, behind Suspense, so the rest of the
// shell stays static.
export default function HostConsoleLayout({ children }: { children: React.ReactNode }) {
  return (
    <ConsoleShell
      openNow={
        <Suspense fallback={null}>
          <OpenNow />
        </Suspense>
      }
    >
      {children}
    </ConsoleShell>
  );
}
