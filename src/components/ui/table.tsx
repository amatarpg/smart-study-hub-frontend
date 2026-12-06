import type { ReactNode } from "react";
import { cn } from "./cn";
import { Skeleton } from "./skeleton";

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  primary?: boolean;
  hideOnCard?: boolean;
  className?: string;
  headerClassName?: string;
  align?: "left" | "right";
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  skeletonRows?: number;
  empty?: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  skeletonRows = 5,
  empty,
  footer,
  className,
}: DataTableProps<T>) {
  const primary = columns.find((column) => column.primary) ?? columns[0];

  if (!loading && rows.length === 0 && empty) {
    return <div className={className}>{empty}</div>;
  }

  return (
    <div className={className}>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-y bg-surface-2/60">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    "whitespace-nowrap px-4 py-2.5 text-meta font-semibold uppercase tracking-[0.08em] text-muted",
                    column.align === "right" && "text-right",
                    column.headerClassName,
                  )}
                >
                  {column.header || <span className="sr-only">Aksi</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: skeletonRows }).map((_, index) => (
                  <tr key={index} className="border-b">
                    {columns.map((column) => (
                      <td key={column.key} className="px-4 py-3.5">
                        <Skeleton className="h-4 w-full max-w-36" />
                      </td>
                    ))}
                  </tr>
                ))
              : rows.map((row) => (
                  <tr
                    key={rowKey(row)}
                    className="border-b transition-colors last:border-0 hover:bg-surface-2/50"
                  >
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={cn(
                          "px-4 py-3 align-middle text-body",
                          column.align === "right" && "text-right",
                          column.className,
                        )}
                      >
                        {column.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 md:hidden">
        {loading
          ? Array.from({ length: Math.min(skeletonRows, 4) }).map((_, index) => (
              <div key={index} className="rounded-panel border bg-surface p-4">
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="mt-2 h-3 w-2/3" />
              </div>
            ))
          : rows.map((row) => (
              <div key={rowKey(row)} className="rounded-panel border bg-surface p-4 shadow-soft">
                <div className="text-body font-semibold text-heading">{primary.render(row)}</div>
                <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
                  {columns
                    .filter((column) => column.key !== primary.key && !column.hideOnCard)
                    .map((column) => (
                      <div key={column.key} className="min-w-0">
                        <dt className="text-meta uppercase tracking-[0.06em] text-muted-2">
                          {column.header}
                        </dt>
                        <dd className="mt-0.5 break-words text-label">{column.render(row)}</dd>
                      </div>
                    ))}
                </dl>
              </div>
            ))}
      </div>

      {footer ? <div className="mt-4">{footer}</div> : null}
    </div>
  );
}
