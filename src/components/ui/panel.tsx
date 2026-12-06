import type { ReactNode } from "react";
import { cn } from "./cn";

export function Panel({
  children,
  className,
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article" | "aside";
}) {
  return <Tag className={cn("card", className)}>{children}</Tag>;
}

interface SectionCardProps {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function SectionCard({
  title,
  description,
  action,
  children,
  footer,
  className,
  bodyClassName,
}: SectionCardProps) {
  return (
    <Panel className={className}>
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
        <div className="min-w-0">
          <h2 className="text-h3 font-semibold">{title}</h2>
          {description ? <p className="mt-1 text-label text-muted">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className={cn("px-5 pb-5 pt-4", bodyClassName)}>{children}</div>
      {footer ? <div className="border-t px-5 py-3.5">{footer}</div> : null}
    </Panel>
  );
}
