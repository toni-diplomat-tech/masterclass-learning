"use client";

import { useId, type ReactNode } from "react";
import { formatFileSize } from "@/lib/format";
import { Icon } from "./icon";
import styles from "./file-field.module.scss";

/**
 * A field for one file: its label above a dashed box that says what to do, or names the chosen `file` and
 * its size. The real `<input type="file">` is stretched, transparent, over the box, so a click, the keyboard
 * and dropping a file all work natively (no drag code). `file` is the parent's state; `onChange` gets each
 * file chosen (the input forgets it, so the same file can be chosen again). `accept` filters the picker only,
 * not a drop: the parent checks the name and sets `error`. `name` names the input; the parent sends `file`.
 */
export function FileField({
  label,
  name,
  accept,
  file,
  onChange,
  hint,
  error,
  disabled = false,
}: {
  label: ReactNode;
  name: string;
  accept: string;
  file: File | null;
  onChange: (file: File) => void;
  hint?: ReactNode;
  error?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const boxId = `${id}-box`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [boxId, hintId, errorId].filter(Boolean).join(" ");

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.box} data-chosen={file !== null || undefined} data-invalid={error ? true : undefined}>
        <Icon name={file ? "file" : "upload"} size={20} className={styles.icon} />
        <span id={boxId} className={styles.text}>
          <span className={styles.what}>{file ? file.name : "Choose a file or drop it here"}</span>
          {file && <span className={styles.size}>{formatFileSize(file.size)} · choose or drop another to replace it</span>}
        </span>
        <input
          id={id}
          name={name}
          type="file"
          accept={accept}
          disabled={disabled}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className={styles.input}
          onChange={(event) => {
            const [chosen] = event.target.files ?? [];
            event.target.value = "";
            if (chosen) onChange(chosen);
          }}
        />
      </div>
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
