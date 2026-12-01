import type { Key, ReactNode } from "react";
import { MISSING } from "@/lib/format";
import { Card } from "./card";
import { EmptyState } from "./text";
import styles from "./data-table.module.scss";

/** How a column's cells read: plain text, right-aligned figures, or a mono code (a Join code). */
export type ColumnKind = "text" | "number" | "code";

export type Column<Row> = {
  header: ReactNode;
  /** The cell's content; `null`, `undefined` or `""` shows the dash for a missing value. */
  cell: (row: Row) => ReactNode;
  kind?: ColumnKind;
  /** The cell names its row (`<th scope="row">`). */
  rowHeader?: boolean;
  /** The header is for screen readers only (an Actions column). */
  srOnlyHeader?: boolean;
  /** A `data-testid` for the column's cells. */
  testId?: (row: Row) => string;
};

/**
 * A data table on a card that scrolls sideways on a phone. It owns the header scopes, numeric alignment,
 * mono codes, the dash for a missing value and the empty state: with no rows it shows `empty` instead of
 * an empty table. `footer` is one row of cells, one per column (a Total).
 */
export function DataTable<Row>({
  rows,
  rowKey,
  columns,
  empty,
  footer,
  testId,
  rowTestId,
  emptyTestId,
}: {
  rows: readonly Row[];
  rowKey: (row: Row) => Key;
  columns: readonly Column<Row>[];
  empty: ReactNode;
  footer?: readonly ReactNode[];
  testId?: string;
  rowTestId?: string;
  emptyTestId?: string;
}) {
  if (rows.length === 0) return <EmptyState testId={emptyTestId}>{empty}</EmptyState>;
  return (
    <Card padded={false} as="div" className={styles.card}>
      <table data-testid={testId}>
        <thead>
          <tr>
            {columns.map((column, index) => (
              <th key={index} scope="col" className={kindClass(column.kind)}>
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
    </Card>
  );
}

function Cell<Row>({ column, testId, children }: { column: Column<Row>; testId?: string; children: ReactNode }) {
  const content = children === null || children === undefined || children === "" ? MISSING : children;
  const className = kindClass(column.kind);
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

function kindClass(kind: ColumnKind = "text"): string | undefined {
  return kind === "text" ? undefined : styles[kind];
}
