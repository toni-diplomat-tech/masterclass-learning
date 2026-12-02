import { Icon, type IconName } from "@/components/icon";
import type { OverviewStep } from "@/lib/masterclass-page";
import styles from "./masterclass-page.module.scss";

const STEP_ICONS: Partial<Record<OverviewStep, IconName>> = { done: "check", running: "pulse", locked: "lock", missed: "minus" };

/**
 * A Workshop's step as a mark (✓, its number, the pulse, a lock, a dash), on the Overview and in the Live
 * tab's run sheet. Only for the eye: its words stand beside it.
 */
export function StepMark({ step, number }: { step: OverviewStep; number: number }) {
  const icon = STEP_ICONS[step];
  return (
    <span className={styles.mark} data-step={step} aria-hidden="true">
      {icon ? <Icon name={icon} /> : number}
    </span>
  );
}
