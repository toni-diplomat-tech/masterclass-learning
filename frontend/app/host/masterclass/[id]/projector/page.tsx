import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireHost } from "@/lib/host-session";
import { getMasterclass, getMasterclassLeaderboard, type MasterclassOverview } from "@/lib/masterclasses";
import { joinLink } from "../join-link";
import { MasterclassBoard } from "./boards";
import { LoadingScreen, MasterclassTitle, NotOpenYet, ProjectorFrame } from "./frame";
import { LiveProjectorScreen } from "./live-projector-screen";

export const metadata: Metadata = { title: "Projector screen · Masterclass Quiz" };

/**
 * The Projector screen: what the room sees, in a window of its own, with no controls and no back office
 * shell. Draft says "Not open yet"; Open follows the Masterclass live; Closed shows the Masterclass leaderboard.
 */
export default function ProjectorScreenPage({ params }: PageProps<"/host/masterclass/[id]/projector">) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <ProjectorScreen params={params} />
    </Suspense>
  );
}

async function ProjectorScreen({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  await requireHost();
  const masterclass = await getMasterclass(id);
  if (!masterclass) notFound();

  if (masterclass.status === "Draft") return <NotOpenYet name={masterclass.name} />;
  if (masterclass.status === "Closed") return <ClosedScreen masterclass={masterclass} />;

  const joinCode = masterclass.joinCode ?? "";
  const { url, address, qrSvg } = await joinLink(joinCode);
  return (
    <LiveProjectorScreen
      masterclass={{
        id: masterclass.id,
        name: masterclass.name,
        courseTitle: masterclass.courseTitle,
        participants: masterclass.participants,
        joinCode,
        joinUrl: url,
        address,
        qrSvg,
      }}
    />
  );
}

// The end of the meeting: the Masterclass leaderboard over all Sessions, and no Join code any more.
async function ClosedScreen({ masterclass }: { masterclass: MasterclassOverview }) {
  const leaderboard = await getMasterclassLeaderboard(masterclass.id);
  return (
    <ProjectorFrame head={<MasterclassTitle name={masterclass.name} courseTitle={masterclass.courseTitle} />} announcement="Masterclass leaderboard">
      <MasterclassBoard rows={leaderboard?.entries ?? []} />
    </ProjectorFrame>
  );
}
