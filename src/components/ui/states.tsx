import { AlertTriangle, Inbox, RefreshCw, WifiOff, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./button";
import { cn } from "./cn";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, compact }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-panel border border-dashed border-border-strong bg-surface-2/40 text-center",
        compact ? "px-4 py-6" : "px-6 py-12",
      )}
    >
      <span className="grid size-11 place-items-center rounded-panel bg-surface text-muted shadow-soft">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className={cn("mt-3 font-semibold text-heading", compact ? "text-label" : "text-body")}>
        {title}
      </p>
      <p className="mt-1 max-w-sm text-label text-muted">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  compact?: boolean;
}

export function ErrorState({ message, onRetry, compact }: ErrorStateProps) {
  const offline = /tidak dapat dijangkau|koneksi|menghubungi/i.test(message);
  const Icon = offline ? WifiOff : AlertTriangle;
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-panel border border-danger/20 bg-danger-soft/40 text-center",
        compact ? "px-4 py-6" : "px-6 py-12",
      )}
      role="alert"
    >
      <span className="grid size-11 place-items-center rounded-panel bg-surface text-danger shadow-soft">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="mt-3 text-body font-semibold text-heading">
        {offline ? "Layanan belum bisa dihubungi" : "Data gagal dimuat"}
      </p>
      <p className="mt-1 max-w-sm text-label text-muted">{message}</p>
      {onRetry ? (
        <Button className="mt-4" size="sm" onClick={onRetry} icon={<RefreshCw className="size-3.5" aria-hidden />}>
          Coba lagi
        </Button>
      ) : null}
    </div>
  );
}

interface InlineAlertProps {
  tone?: "info" | "warning" | "danger" | "success";
  title?: string;
  children: ReactNode;
  action?: ReactNode;
}

const ALERT_TONE = {
  info: "border-info/20 bg-info-soft text-info",
  warning: "border-warning/25 bg-warning-soft text-warning",
  danger: "border-danger/25 bg-danger-soft text-danger",
  success: "border-success/25 bg-success-soft text-success",
};

export function InlineAlert({ tone = "info", title, children, action }: InlineAlertProps) {
  return (
    <div className={cn("flex flex-wrap items-start gap-3 rounded-panel border px-4 py-3", ALERT_TONE[tone])} role="note">
      <div className="min-w-0 flex-1">
        {title ? <p className="text-label font-semibold">{title}</p> : null}
        <div className={cn("text-label", title && "mt-0.5 text-text/80")}>{children}</div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
