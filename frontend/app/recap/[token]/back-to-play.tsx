"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLivePhone } from "@/lib/live-masterclass";

/**
 * A Participant reading their own Recap while their Masterclass is still Masterclass Open keeps following
 * it: once the Host starts the next Session (a Question is on), the phone goes back to /play to answer it.
 * When the Masterclass closes, the Recap renders again with its final Workshops. Renders nothing.
 */
export function BackToPlay({ masterclassId }: { masterclassId: number }) {
  const { session, closed } = useLivePhone(masterclassId);
  const router = useRouter();
  const sessionRunning = session.step === "question" || session.step === "revealed";

  useEffect(() => {
    if (sessionRunning) router.push("/play");
  }, [sessionRunning, router]);

  useEffect(() => {
    if (closed) router.refresh();
  }, [closed, router]);

  return null;
}
