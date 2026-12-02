import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icon";
import styles from "./page.module.scss";

export type PageWidth = "phone" | "text";

/**
 * The <main> of a Participant screen: its width (phone column, reading text) and padding. It declares the
 * `phone` surface as `data-surface`. The Host console and the Projector screen have a <main> of their own.
 */
export function Page({ width, center = false, children }: { width: PageWidth; center?: boolean; children: ReactNode }) {
  return (
    <main data-surface="phone" className={[styles.page, styles[width], center && styles.center].filter(Boolean).join(" ")}>
      {children}
    </main>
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
