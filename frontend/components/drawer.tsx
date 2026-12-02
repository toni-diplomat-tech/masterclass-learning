"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./button";
import styles from "./drawer.module.scss";

export type DrawerSide = "start" | "end";

/**
 * A panel that slides over the page from one side: a native modal `<dialog>` rendered in place, never a
 * portal, so it sits in the top layer and still inherits its surface and theme. `open` is the parent's state;
 * every way of closing (Esc, the close button, and for side `start` a click on the backdrop) asks `onClose`.
 * Side `start` is the phone menu (as wide as the sidebar); side `end` holds a form (up to `$console-drawer`)
 * and ignores the backdrop, so a stray click keeps what was typed. `footer` stays put while the content
 * scrolls. While `busy` (an action on its way) nothing closes it. Focus goes back to where it was.
 */
export function Drawer({
  open,
  onClose,
  title,
  side = "end",
  footer,
  busy = false,
  id,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  side?: DrawerSide;
  footer?: ReactNode;
  busy?: boolean;
  id?: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      opener.current = document.activeElement;
      element.showModal();
    } else if (!open && element.open) {
      element.close();
    }
  }, [open]);

  return (
    // The backdrop click is a pointer shortcut; the keyboard has Esc and the close button.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={dialog}
      id={id}
      aria-labelledby={titleId}
      className={`${styles.drawer} ${styles[side]}`}
      onCancel={(event) => {
        event.preventDefault(); // The parent's state closes it.
        if (!busy) onClose();
      }}
      onClose={() => {
        // The browser may close it on its own (an Esc it won't let us cancel, as without a user activation
        // since the last one); while busy show it again, else keep the parent's state in step.
        if (open && busy) {
          dialog.current?.showModal();
          return;
        }
        if (open) onClose();
        if (opener.current instanceof HTMLElement && opener.current.isConnected) opener.current.focus();
      }}
      onClick={(event) => {
        // A click on the dialog itself, not on the panel inside it, is a click on the backdrop.
        if (side === "start" && !busy && event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.panel}>
        <header className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <Button variant="ghost" icon="close" aria-label="Close" title="Close" disabled={busy} onClick={onClose} />
        </header>
        <div className={styles.body}>{children}</div>
        {footer !== undefined && <footer className={styles.footer}>{footer}</footer>}
      </div>
    </dialog>
  );
}
