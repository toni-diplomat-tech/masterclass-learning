import { Button, buttonClass } from "@/components/button";
import { Icon } from "@/components/icon";
import type { MasterclassStatus } from "@/lib/domain";

const LABEL = "Projector screen";

/**
 * Opens the Projector screen in a window of its own: one named window per Masterclass, so a second press
 * brings back the same window. It does not say whether one is open. Disabled on a Draft, which the room has
 * nothing to see of yet. `iconOnly` for the Live tab's bottom bar on phones.
 */
export function ProjectorScreenLink({
  masterclass,
  iconOnly = false,
}: {
  masterclass: { id: number; status: MasterclassStatus };
  iconOnly?: boolean;
}) {
  if (masterclass.status === "Draft") {
    const why = "The Projector screen opens once the Masterclass is Open";
    return iconOnly ? (
      <Button variant="secondary" icon="monitor" aria-label={LABEL} title={why} disabled />
    ) : (
      <Button variant="secondary" icon="monitor" title={why} disabled>
        {LABEL}
      </Button>
    );
  }
  return (
    <a
      href={`/host/masterclass/${masterclass.id}/projector`}
      target={`projector-${masterclass.id}`}
      title="Open the Projector screen in its own window"
      aria-label={iconOnly ? LABEL : undefined}
      className={buttonClass({ variant: "secondary", iconOnly })}
    >
      <Icon name="monitor" />
      {!iconOnly && LABEL}
    </a>
  );
}
