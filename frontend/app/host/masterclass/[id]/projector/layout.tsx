import type { ReactNode } from "react";
import { FollowTheme } from "./follow-theme";

/** Every state of the Projector screen, Draft and Closed too, follows the theme chosen in the Host console. */
export default function ProjectorScreenLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <FollowTheme />
    </>
  );
}
