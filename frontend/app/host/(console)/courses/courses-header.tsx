import type { ReactNode } from "react";
import { PageHeader } from "@/components/page";

/** The Courses list's header, also over its loading and failed states; `actions` holds Import Course. */
export function CoursesHeader({ actions }: { actions?: ReactNode }) {
  return <PageHeader title="Courses" description="What you teach. Each Course comes from its Import file." actions={actions} />;
}
