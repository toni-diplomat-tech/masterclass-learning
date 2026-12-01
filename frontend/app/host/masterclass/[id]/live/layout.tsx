import { AppHeader } from "@/components/app-header";

// The projector faces the room, so it wears the Participants' header, not the Host console.
export default function ProjectorLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader />
      {children}
    </>
  );
}
