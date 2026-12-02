import type { Viewport } from "next";

// Participant screens (join, play, Recap) are app-like: each is a PhoneShell, one viewport tall. The page
// runs under the notch and home bar (the shell pads by the safe areas), and an on-screen keyboard shrinks
// the viewport, so the Join code field scrolls into view inside the shell instead of under the keyboard.
export const viewport: Viewport = {
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function ParticipantLayout({ children }: { children: React.ReactNode }) {
  return children;
}
