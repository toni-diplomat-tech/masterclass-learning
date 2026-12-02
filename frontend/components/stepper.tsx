"use client";

import { useId, useState } from "react";
import { Button } from "./button";
import styles from "./stepper.module.scss";

/**
 * A whole number between `min` and `max`: − and + around a real number input (named `name`, so typing and
 * FormData work), with its `label` and an optional `hint` beside it ("of 12"), tied by `aria-describedby`. A
 * button is disabled at its end. What is typed is kept while the field has focus (so it can be cleared to type
 * another number) and reaches `onChange` as a whole number within the bounds.
 */
export function Stepper({
  label,
  name,
  value,
  min,
  max,
  onChange,
  hint,
}: {
  label: string;
  name: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  hint?: string;
}) {
  const id = useId();
  const hintId = hint === undefined ? undefined : `${id}-hint`;
  // What is typed, while it differs from `value` (an empty field, or a number out of bounds); null: `value`.
  const [typed, setTyped] = useState<string | null>(null);
  const clamp = (number: number) => Math.min(max, Math.max(min, number));

  return (
    <div className={styles.stepper}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {hint !== undefined && (
        <span id={hintId} className={styles.hint}>
          {hint}
        </span>
      )}
      <div className={styles.controls}>
        <Button
          variant="secondary"
          icon="minus"
          aria-label={`Fewer: ${label}`}
          disabled={value <= min}
          onClick={() => {
            setTyped(null);
            onChange(clamp(value - 1));
          }}
        />
        <input
          id={id}
          name={name}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={1}
          value={typed ?? String(value)}
          aria-describedby={hintId}
          className={styles.input}
          onChange={(event) => {
            const text = event.target.value;
            setTyped(text);
            const number = Math.floor(Number(text));
            if (text.trim() !== "" && Number.isFinite(number)) onChange(clamp(number));
          }}
          onBlur={() => setTyped(null)}
        />
        <Button
          variant="secondary"
          icon="plus"
          aria-label={`More: ${label}`}
          disabled={value >= max}
          onClick={() => {
            setTyped(null);
            onChange(clamp(value + 1));
          }}
        />
      </div>
    </div>
  );
}
