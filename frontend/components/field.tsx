"use client";

import { useId, type ReactNode } from "react";
import styles from "./field.module.scss";

export type FieldVariant = "stacked" | "hero";

/** What Field hands its control: spread it onto the input or select so its label, hint and error are wired. */
export type FieldControlProps = {
  id: string;
  className: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
};

/**
 * A form field: its label above the control, then an optional hint and error, tied to the control by id
 * (`aria-describedby`, `aria-invalid`). `stacked` for ordinary fields; `hero` for the big mono Join code.
 */
export function Field({
  label,
  hint,
  error,
  variant = "stacked",
  className,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  variant?: FieldVariant;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={[styles.field, styles[variant], className].filter(Boolean).join(" ")}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {children({ id, className: styles.control, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
