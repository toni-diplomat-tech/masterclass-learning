import Link from "next/link";
import { buttonClass } from "@/components/button";
import { EmptyState } from "@/components/text";

// No Course with this id: a mistyped or old address (a Course is never deleted).
export default function CourseNotFound() {
  return (
    <EmptyState
      title="No such Course"
      icon="info"
      action={
        <Link href="/host/courses" className={buttonClass({ variant: "secondary" })}>
          Courses
        </Link>
      }
    >
      Check the address, or find the Course in the list.
    </EmptyState>
  );
}
