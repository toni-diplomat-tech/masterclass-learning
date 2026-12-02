import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Icon } from "@/components/icon";
import { listMasterclasses, type MasterclassOverview } from "@/lib/masterclasses";
import styles from "./console.module.scss";

/**
 * The sidebar's shortcut to the Open Masterclass (at most one is Open); nothing when none is. The layout
 * streams it in behind Suspense, so the rest of the shell stays static. Opening or closing a Masterclass
 * refreshes the page, and with it this read.
 */
export async function OpenNow() {
  let open: MasterclassOverview | undefined;
  try {
    open = (await listMasterclasses()).find((masterclass) => masterclass.status === "Open");
  } catch (error) {
    unstable_rethrow(error); // An ended login redirects to the login page.
    return null; // Only a shortcut: the page itself says when the backend fails.
  }
  if (!open) return null;

  // Until the Host control screen lands on the Masterclass page, the shortcut opens today's live screen.
  return (
    <div className={styles.group}>
      <p className={styles.groupLabel} aria-hidden="true">
        Open now
      </p>
      <ul className={styles.links}>
        <li>
          <Link href={`/host/masterclass/${open.id}/live`} title={`Open now: ${open.name}`} className={styles.navLink}>
            <Icon name="pulse" />
            <span className={styles.label}>
              <span className={styles.srOnly}>Open now: </span>
              {open.name}
            </span>
          </Link>
        </li>
      </ul>
    </div>
  );
}
