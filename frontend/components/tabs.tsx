import Link from "next/link";
import { useId } from "react";
import styles from "./tabs.module.scss";

/**
 * A tab: a link to its page. `current` marks the page shown (`aria-current="page"`). `disabled` is the reason
 * the tab does not apply: the tab is then no link, `aria-disabled`, and the reason is read out with it (and
 * shown on hover). A disabled tab can still be current (the address works, the tab does not apply). `live`
 * adds a green dot (the Masterclass is Open), with the word for screen readers.
 */
export type TabItem = { href: string; label: string; current?: boolean; disabled?: string; live?: boolean };

/**
 * Underline tabs: a `<nav>` named `label`, holding links, that scrolls sideways when narrow. Only the current
 * tab has an edge (its underline), so in forced colours, where fills vanish and every border shows, it is
 * still the only tab that looks current.
 */
export function Tabs({ label, items }: { label: string; items: TabItem[] }) {
  const id = useId();
  return (
    <nav aria-label={label} className={styles.tabs}>
      <ul className={styles.list}>
        {items.map((item, index) => (
          <li key={item.href} className={styles.item}>
            {item.disabled === undefined ? (
              <Link href={item.href} aria-current={item.current ? "page" : undefined} className={styles.tab}>
                <TabLabel item={item} />
              </Link>
            ) : (
              <>
                <span
                  role="link"
                  aria-disabled="true"
                  aria-current={item.current ? "page" : undefined}
                  aria-describedby={`${id}-${index}`}
                  tabIndex={0}
                  title={item.disabled}
                  className={styles.tab}
                >
                  <TabLabel item={item} />
                </span>
                <span id={`${id}-${index}`} className={styles.srOnly}>
                  {item.disabled}
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

function TabLabel({ item }: { item: TabItem }) {
  return (
    <>
      {item.label}
      {item.live && (
        <>
          <span className={styles.dot} aria-hidden="true" />
          <span className={styles.srOnly}> (live)</span>
        </>
      )}
    </>
  );
}
