import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "./cn";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({ eyebrow, title, description, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow ? (
          <p className="flex items-center gap-2 text-meta font-semibold uppercase tracking-[0.12em] text-muted">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden />
            <span className="truncate">{eyebrow}</span>
          </p>
        ) : null}
        <h1 className="mt-2 text-h1 font-semibold text-heading">{title}</h1>
        {description ? (
          <p className="mt-2 max-w-[62ch] text-body text-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

interface TabItem {
  key: string;
  label: string;
  href: string;
  count?: number;
}

export function TabNav({ items, active }: { items: TabItem[]; active: string }) {
  return (
    <nav
      aria-label="Bagian halaman"
      className="-mx-1 flex gap-1 overflow-x-auto px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {items.map((item) => {
        const isActive = item.key === active;
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex h-10 shrink-0 items-center gap-2 rounded-control px-3.5 text-label font-medium transition-colors",
              isActive
                ? "bg-surface text-heading shadow-soft ring-1 ring-border"
                : "text-muted hover:bg-surface-2 hover:text-text",
            )}
          >
            {item.label}
            {typeof item.count === "number" ? (
              <span
                className={cn(
                  "num rounded-full px-1.5 py-0.5 text-meta",
                  isActive ? "bg-accent-soft text-accent-ink" : "bg-surface-2 text-muted",
                )}
              >
                {item.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
