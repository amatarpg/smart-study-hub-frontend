import type { ReactNode } from "react";
import type { StatusTone } from "@/lib/format";
import { cn } from "./cn";

const TONES: Record<StatusTone, string> = {
  neutral: "bg-surface-2 text-muted border-border",
  success: "bg-success-soft text-success border-success/20",
  warning: "bg-warning-soft text-warning border-warning/25",
  danger: "bg-danger-soft text-danger border-danger/25",
  info: "bg-info-soft text-info border-info/20",
  accent: "bg-accent-soft text-accent-ink border-accent/20",
};

interface BadgeProps {
  tone?: StatusTone;
  children: ReactNode;
  className?: string;
  dot?: boolean;
}

export function Badge({ tone = "neutral", children, className, dot = false }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-meta font-semibold leading-none whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {dot ? <span className="size-1.5 rounded-full bg-current" aria-hidden /> : null}
      {children}
    </span>
  );
}

export function CountBadge({ children }: { children: ReactNode }) {
  return (
    <span className="num inline-flex min-w-6 items-center justify-center rounded-full bg-surface-2 px-2 py-0.5 text-meta font-semibold text-muted">
      {children}
    </span>
  );
}
