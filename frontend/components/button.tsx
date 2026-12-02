import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "./icon";
import styles from "./button.module.scss";

/**
 * `primary` the main action (red fill; one per view), `secondary` (surface), `danger` a destructive action on a
 * page (never filled: a neutral outline with red text, a red tint on hover), `danger-confirm` the one filled red
 * button that confirms it, only inside a ConfirmAction dialog, `ghost` (no fill).
 */
export type ButtonVariant = "primary" | "secondary" | "danger" | "danger-confirm" | "ghost";
export type ButtonSize = "md" | "lg";

/**
 * The class names of a button, for a link that looks like one. `iconOnly` makes it square (a link holding
 * just an Icon, with its own `aria-label`).
 */
export function buttonClass({
  variant = "primary",
  size = "md",
  block = false,
  iconOnly = false,
}: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean; iconOnly?: boolean } = {}) {
  return [styles.button, styles[variant], styles[size], block && styles.block, iconOnly && styles.iconOnly].filter(Boolean).join(" ");
}

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  loading?: boolean;
  /** An Icon before the label. Without a label the button is square and needs an `aria-label`. */
  icon?: IconName;
} & ({ children: ReactNode } | { children?: never; icon: IconName; "aria-label": string });

/**
 * The button: a pill on the phone and the projector, 8px corners on the console. `loading` disables it and
 * shows a spinner in place of the icon (pass the "…ing" label). `block` makes it full width, as on the phone.
 */
export function Button({ variant, size, block, loading = false, icon, disabled, children, type = "button", ...props }: ButtonProps) {
  const iconOnly = icon !== undefined && (children === undefined || children === null);
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass({ variant, size, block, iconOnly })}
    >
      {loading ? <span className={styles.spinner} aria-hidden="true" /> : icon && <Icon name={icon} size={size === "lg" ? 20 : 16} />}
      {children}
    </button>
  );
}
