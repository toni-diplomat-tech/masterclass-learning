"use client";

import { Button } from "@/components/button";
import { Stack } from "@/components/page";
import { EmptyState } from "@/components/text";
import { CoursesHeader } from "./courses-header";

// The Courses list failed to load (the backend is down or answered with an error): say so, and try again.
export default function CoursesError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Stack gap="lg">
      <CoursesHeader />
      <EmptyState
        tone="error"
        icon="error"
        title="The Courses could not be loaded"
        action={
          <Button variant="secondary" onClick={() => retry()}>
            Try again
          </Button>
        }
      >
        The server may be busy or out of reach.
      </EmptyState>
    </Stack>
  );
}
