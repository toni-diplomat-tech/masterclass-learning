import Link from "next/link";
import { buttonClass } from "@/components/button";
import { EmptyState } from "@/components/text";

// No Masterclass with this id: deleted, or a mistyped address.
export default function MasterclassNotFound() {
  return (
    <EmptyState
      title="Masterclass not found"
      icon="info"
      action={
        <Link href="/host" className={buttonClass({ variant: "secondary" })}>
          Masterclasses
        </Link>
      }
    >
      It may have been deleted.
    </EmptyState>
  );
}
