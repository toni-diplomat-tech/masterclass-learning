import type { ReactNode } from "react";
import styles from "./page.module.scss";

export type PageWidth = "phone" | "text" | "projector";

/**
 * The <main> of a screen: its width (phone column, reading text, projector) and padding. The Host console
 * has a <main> of its own, in its layout.
 * It declares the surface as `data-surface`: `projector` for the projector width, `phone` for the rest.
 * Projector rules hang off it through the `on-projector` mixin.
 */
export function Page({ width, center = false, children }: { width: PageWidth; center?: boolean; children: ReactNode }) {
  return (
    <main
      data-surface={width === "projector" ? "projector" : "phone"}
      className={[styles.page, styles[width], center && styles.center].filter(Boolean).join(" ")}
    >
      {children}
    </main>
  );
}

/** A row of meta chips (Workshop · Question 2 of 5 · Medium). */
export function Chips({ items, testId }: { items: ReactNode[]; testId?: string }) {
  return (
    <p className={styles.chips} data-testid={testId}>
      {items.map((item, index) => (
        <span key={index} className={styles.chip}>
          {item}
        </span>
      ))}
    </p>
  );
}

/** A small muted label above a heading (the Masterclass name, the Course title). */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className={styles.eyebrow}>{children}</p>;
}

/** A page's title, with an optional Eyebrow above it (the back office, Results, a Recap). */
export function PageHeader({ eyebrow, title }: { eyebrow?: ReactNode; title: ReactNode }) {
  return (
    <header className={styles.header}>
      {eyebrow !== undefined && <Eyebrow>{eyebrow}</Eyebrow>}
      <h1>{title}</h1>
    </header>
  );
}

/** A vertical stack with even gaps. */
export function Stack({ gap = "md", children }: { gap?: "sm" | "md" | "lg"; children: ReactNode }) {
  return <div className={`${styles.stack} ${styles[gap]}`}>{children}</div>;
}
