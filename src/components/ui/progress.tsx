import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";

interface StatProps {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  className?: string;
}

export function Stat({ label, value, hint, icon: Icon, className }: StatProps) {
  return (
    <div className={cn("card flex flex-col justify-between gap-3 p-4", className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-meta font-semibold uppercase tracking-[0.08em] text-muted">{label}</p>
        {Icon ? <Icon className="size-4 text-muted-2" aria-hidden /> : null}
      </div>
      <div>
        <p className="num font-display text-h2 font-semibold leading-none text-heading">{value}</p>
        {hint ? <p className="mt-1.5 text-meta text-muted">{hint}</p> : null}
      </div>
    </div>
  );
}

interface ProgressRingProps {
  value: number;
  total: number;
  size?: number;
  label?: string;
}

export function ProgressRing({ value, total, size = 104, label }: ProgressRingProps) {
  const safeTotal = total > 0 ? total : 1;
  const ratio = Math.min(1, Math.max(0, value / safeTotal));
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label ?? "Kesiapan"}: ${value} dari ${total} selesai`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--border)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
          style={{ transition: "stroke-dashoffset 600ms cubic-bezier(0.22,1,0.36,1)" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="num font-display text-h3 font-semibold leading-none text-heading">
          {value}
          <span className="text-muted">/{total}</span>
        </span>
        <span className="mt-1 text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
          Selesai
        </span>
      </div>
    </div>
  );
}

export function Meter({ value, total, tone = "accent" }: { value: number; total: number; tone?: "accent" | "warning" | "danger" }) {
  const ratio = total > 0 ? Math.min(1, Math.max(0, value / total)) : 0;
  const color = tone === "warning" ? "var(--warning)" : tone === "danger" ? "var(--danger)" : "var(--accent)";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden>
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${ratio * 100}%`, backgroundColor: color }}
      />
    </div>
  );
}
