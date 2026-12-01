"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLiveRecap } from "@/lib/live-masterclass";

/**
 * A Participant reading their own Recap while their Masterclass is still Masterclass Open keeps following
 * it: once the Host starts the next Session (a Question is on), the phone goes back to /play to answer it.
 * When the Masterclass closes, the Recap renders again with its final Workshops. Renders nothing.
 */
export function BackToPlay({ masterclassId }: { masterclassId: number }) {
  const { followUp } = useLiveRecap(masterclassId);
  const router = useRouter();

  useEffect(() => {
    if (followUp === "play") router.push("/play");
    else if (followUp === "refresh") router.refresh();
  }, [followUp, router]);

  return null;
}
