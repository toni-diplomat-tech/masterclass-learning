"use client";

import { Button } from "@/components/button";
import { EmptyState } from "@/components/text";

// A Masterclass page that failed to load (the backend is down or answered with an error): say so, and try again.
export default function MasterclassError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <EmptyState
      tone="error"
      icon="error"
      title="This Masterclass could not be loaded"
      action={
        <Button variant="secondary" onClick={() => retry()}>
          Try again
        </Button>
      }
    >
      The server may be busy or out of reach.
    </EmptyState>
  );
}
