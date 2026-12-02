import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icon";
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

/** A step back up in a page's breadcrumbs. */
export type Breadcrumb = { href: string; label: string };

/**
 * A page's title. Today's screens may put an Eyebrow above it (Results, the Recap). A console page may add
 * `breadcrumbs` (the pages above it; the title is the last crumb, the current page), a `status` beside the
 * title (a Pill), a `description` under it, `actions` (buttons; the danger one last, set apart) and `tabs` (a
 * Tabs bar along its foot). Below `lg` the actions sit under the title and the tabs under them; from `lg` the
 * actions move to the right end of the tabs' row.
 */
export function PageHeader({
  eyebrow,
  title,
  breadcrumbs,
  status,
  description,
  actions,
  tabs,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  breadcrumbs?: Breadcrumb[];
  status?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  tabs?: ReactNode;
}) {
  if (breadcrumbs === undefined && status === undefined && description === undefined && actions === undefined && tabs === undefined) {
    return (
      <header className={styles.header}>
        {eyebrow !== undefined && <Eyebrow>{eyebrow}</Eyebrow>}
        <h1>{title}</h1>
      </header>
    );
  }
  return (
    <header className={`${styles.header} ${tabs !== undefined ? styles.withTabs : actions !== undefined ? styles.split : ""}`}>
      {breadcrumbs !== undefined && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumbs" className={styles.breadcrumbs}>
          <ol>
            {breadcrumbs.map((crumb) => (
              <li key={crumb.href}>
                <Link href={crumb.href}>{crumb.label}</Link>
                <Icon name="chevron-right" className={styles.crumbSeparator} />
              </li>
            ))}
            <li aria-current="page">{title}</li>
          </ol>
        </nav>
      )}
      <div className={styles.heading}>
        {eyebrow !== undefined && <Eyebrow>{eyebrow}</Eyebrow>}
        <div className={styles.titleRow}>
          <h1>{title}</h1>
          {status}
        </div>
        {description !== undefined && <p className={styles.description}>{description}</p>}
      </div>
      {actions !== undefined && <div className={styles.actions}>{actions}</div>}
      {tabs !== undefined && <div className={styles.tabs}>{tabs}</div>}
    </header>
  );
}

/** A vertical stack with even gaps. */
export function Stack({ gap = "md", children }: { gap?: "sm" | "md" | "lg"; children: ReactNode }) {
  return <div className={`${styles.stack} ${styles[gap]}`}>{children}</div>;
}
