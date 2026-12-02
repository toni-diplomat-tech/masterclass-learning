import type { Key, ReactNode } from "react";
import { MISSING } from "@/lib/format";
import { Card } from "./card";
import { StickyBox } from "./sticky-box";
import { EmptyState } from "./text";
import styles from "./data-table.module.scss";

/**
 * How a column's cells read: plain text, right-aligned figures, a mono code (a Join code), or `cell`: centred and
 * tight around a grid or heatmap cell.
 */
export type ColumnKind = "text" | "number" | "code" | "cell";

export type Column<Row> = {
  header: ReactNode;
  /** The cell's content; `null`, `undefined` or `""` shows the dash for a missing value. */
  cell: (row: Row) => ReactNode;
  kind?: ColumnKind;
  /** The cell names its row (`<th scope="row">`). */
  rowHeader?: boolean;
  /** The header is for screen readers only (an Actions column). */
  srOnlyHeader?: boolean;
  /** The rows are sorted by this column (`aria-sort`). */
  sort?: "ascending" | "descending";
  /** A class for the column's header and cells (a width, a divider). */
  className?: string;
  /** A `data-testid` for the column's cells. */
  testId?: (row: Row) => string;
};

/**
 * A data table on a card that scrolls sideways on a phone. It owns the header scopes, numeric alignment,
 * mono codes, the dash for a missing value and the empty state: with no rows it shows `empty` instead of
 * an empty table. `footer` is one row of cells, one per column (a Total, the heatmap's Group row).
 *
 * `sticky` is for a big grid (the heatmap, the live grid): the table scrolls both ways in its own box (at most
 * about a screen tall), and its header row, its first column and its footer row stay in place. The box is a
 * focusable region named `sticky.label`, so arrow keys scroll it, and a focused link in it scrolls fully into view.
 * A "Skip the table" link comes first, to `#<sticky.id>-end` right after it.
 */
export function DataTable<Row>({
  rows,
  rowKey,
  columns,
  empty,
  footer,
  sticky,
  testId,
  rowTestId,
  emptyTestId,
}: {
  rows: readonly Row[];
  rowKey: (row: Row) => Key;
  columns: readonly Column<Row>[];
  empty: ReactNode;
  footer?: readonly ReactNode[];
  sticky?: { label: string; id: string };
  testId?: string;
  rowTestId?: string;
  emptyTestId?: string;
}) {
  if (rows.length === 0) return <EmptyState testId={emptyTestId}>{empty}</EmptyState>;
  const table = (
    <table data-testid={testId}>
      <thead>
        <tr>
          {columns.map((column, index) => (
            <th key={index} scope="col" aria-sort={column.sort} className={classOf(column)}>
              {column.srOnlyHeader ? <span className={styles.srOnly}>{column.header}</span> : column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)} data-testid={rowTestId}>
            {columns.map((column, index) => (
              <Cell key={index} column={column} testId={column.testId?.(row)}>
                {column.cell(row)}
              </Cell>
            ))}
          </tr>
        ))}
      </tbody>
      {footer && (
        <tfoot>
          <tr>
            {columns.map((column, index) => (
              <Cell key={index} column={column}>
                {footer[index]}
              </Cell>
            ))}
          </tr>
        </tfoot>
      )}
    </table>
  );
  if (!sticky) {
    return (
      <Card padded={false} as="div" className={styles.card}>
        {table}
      </Card>
    );
  }
  return (
    <div className={styles.stickyTable}>
      <a href={`#${sticky.id}-end`} className={styles.skip}>
        Skip the table
      </a>
      <StickyBox label={sticky.label} className={styles.sticky}>
        {table}
      </StickyBox>
      <span id={`${sticky.id}-end`} tabIndex={-1} className={styles.end} />
    </div>
  );
}

function Cell<Row>({ column, testId, children }: { column: Column<Row>; testId?: string; children: ReactNode }) {
  const content = children === null || children === undefined || children === "" ? MISSING : children;
  const className = classOf(column);
  if (column.rowHeader) {
    return (
      <th scope="row" data-testid={testId} className={className}>
        {content}
      </th>
    );
  }
  return (
    <td data-testid={testId} className={className}>
      {content}
    </td>
  );
}

function classOf<Row>({ kind = "text", className }: Column<Row>): string | undefined {
  return [kind === "text" ? undefined : styles[kind], className].filter(Boolean).join(" ") || undefined;
}
