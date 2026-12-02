import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Stack } from "@/components/page";
import { PhoneShell } from "@/components/phone-shell";
import { currentMasterclassRank, currentParticipant } from "@/lib/participant";
import { inMasterclassOpen } from "@/lib/participant-cookie";
import { currentRecapToken } from "@/lib/recaps";
import styles from "@/app/participant.module.scss";
import { LiveParticipant } from "./live-participant";
import { RankCard } from "./rank-card";
import { RecapLink } from "./recap-link";

export const metadata: Metadata = { title: "Play · Masterclass Quiz" };

export default function PlayPage() {
  return (
    <Suspense
      fallback={
        <PhoneShell>
          <p className={styles.waiting}>Loading…</p>
        </PhoneShell>
      }
    >
      <ParticipantScreen />
    </Suspense>
  );
}

// The phone follows the server (LiveParticipant): waiting screen, then each Question as it starts. Once
// the Masterclass is Masterclass Closed (the Host closed it, or its last Workshop's Session ended), the
// Masterclass Closed screen: the Participant's rank on the Masterclass leaderboard, then their Recap link.
// The Participant's Nickname sits in the header throughout.
async function ParticipantScreen() {
  const participant = await currentParticipant();
  if (!participant) redirect("/");
  const open = inMasterclassOpen(participant);
  const [recapToken, rank] = await Promise.all([currentRecapToken(), open ? null : currentMasterclassRank()]);

  if (open) {
    return (
      <LiveParticipant
        masterclassId={participant.masterclassId}
        masterclassName={participant.masterclassName}
        nickname={participant.nickname}
        recapToken={recapToken}
      />
    );
  }
  return (
    <PhoneShell nickname={participant.nickname}>
      <Stack>
        <p data-testid="masterclass-closed" className={styles.waiting}>
          This Masterclass is closed.
        </p>
        {rank && (
          <RankCard testId="my-masterclass-score" points={rank.points} rank={rank.rank} of={rank.of} where="in this Masterclass" />
        )}
        <RecapLink recapToken={recapToken} />
      </Stack>
    </PhoneShell>
  );
}
