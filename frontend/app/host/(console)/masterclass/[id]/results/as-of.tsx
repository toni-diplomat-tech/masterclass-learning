"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LocalTime } from "@/components/local-date";
import styles from "./results.module.scss";

/**
 * While the Masterclass is Open the Results are a snapshot: say when it was taken, in the browser's time zone,
 * and read them again on Refresh.
 */
export function AsOf({ iso }: { iso: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <p className={styles.asOf}>
      Ended Sessions only, as of <LocalTime iso={iso} />.{" "}
      <button type="button" className={styles.refresh} disabled={pending} onClick={() => startTransition(() => router.refresh())}>
        {pending ? "Refreshing…" : "Refresh"}
      </button>
    </p>
  );
}
