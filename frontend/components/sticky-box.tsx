"use client";

import type { FocusEvent, ReactNode } from "react";

/**
 * The scroll box of a sticky DataTable: a focusable, named region, so arrow keys scroll it. A focused link or
 * control inside it is brought fully into view, clear of the parts that stay in place (the header row, the row
 * header column and the footer row): the browser's own scroll into view does not know they cover part of the box.
 */
export function StickyBox({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  return (
    // A scroll box the keyboard has to reach; it listens for focus moving inside it, not for input.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions
    <div role="region" aria-label={label} tabIndex={0} className={className} onFocus={revealFocused}>
      {children}
    </div>
  );
}

// After the browser has scrolled the focused element into view (on the next frame), scroll it further, if needed,
// so no part of it stays under a fixed part of the table.
function revealFocused(event: FocusEvent<HTMLDivElement>) {
  const box = event.currentTarget;
  const target = event.target;
  if (target === box) return;
  requestAnimationFrame(() => box.scrollBy(...scrollToReveal(box, target)));
}

function scrollToReveal(box: HTMLElement, target: Element): [number, number] {
  const table = box.querySelector("table");
  if (!table) return [0, 0];
  const view = box.getBoundingClientRect();
  const left = view.left + box.clientLeft;
  const top = view.top + box.clientTop;
  const right = left + box.clientWidth;
  const bottom = top + box.clientHeight;
  const rect = target.getBoundingClientRect();
  const cell = target.closest("th, td");

  // What covers the box: the row header column on the left, the header row on top, the footer row at the bottom.
  // A target inside one of them only moves along the other axis.
  const inRowHeader = cell?.matches("tr > :first-child") ?? false;
  const inHead = Boolean(cell?.closest("thead"));
  const inFoot = Boolean(cell?.closest("tfoot"));
  const start = inRowHeader ? left : left + (table.rows[0]?.cells[0]?.getBoundingClientRect().width ?? 0);
  const over = inHead || inFoot ? top : top + (table.tHead?.getBoundingClientRect().height ?? 0);
  const under = inHead || inFoot ? bottom : bottom - (table.tFoot?.getBoundingClientRect().height ?? 0);

  return [shift(rect.left, rect.right, start, right), shift(rect.top, rect.bottom, over, under)];
}

// How far to scroll so [from, to] fits in [min, max]; its start wins when it is bigger than the room.
function shift(from: number, to: number, min: number, max: number): number {
  if (from < min) return from - min;
  if (to > max) return Math.min(to - max, from - min);
  return 0;
}
