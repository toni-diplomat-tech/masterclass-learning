import { AppHeader } from "@/components/app-header";

// Participant screens (join, play, Recap): the frosted header above a phone-first column.
export default function ParticipantLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader />
      {children}
    </>
  );
}
