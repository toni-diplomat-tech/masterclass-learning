import { Stack } from "@/components/page";
import { Skeleton } from "@/components/skeleton";
import styles from "./masterclass-page.module.scss";

/** A Masterclass page while it loads: the header's lines, the tiles and the rows below. */
export function MasterclassPageSkeleton() {
  return (
    <Stack gap="lg">
      <div className={styles.skeletonHeader}>
        <Skeleton kind="text" count={2} />
      </div>
      <Skeleton kind="tiles" count={4} />
      <Skeleton kind="table" count={4} />
    </Stack>
  );
}
