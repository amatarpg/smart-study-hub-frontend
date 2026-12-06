import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "sm" | "icon";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-accent text-on-accent border border-transparent shadow-soft hover:bg-accent-strong active:translate-y-px",
  secondary:
    "bg-surface text-text border border-border shadow-soft hover:border-border-strong hover:bg-surface-2",
  ghost: "text-text border border-transparent hover:bg-surface-2",
  danger:
    "bg-danger-soft text-danger border border-danger/25 hover:border-danger/50",
};

const SIZES: Record<Size, string> = {
  md: "h-11 px-4 text-label gap-2",
  sm: "h-9 px-3 text-meta gap-1.5",
  icon: "h-11 w-11 justify-center",
};

export function buttonClass(variant: Variant = "secondary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center rounded-control font-semibold tracking-[-0.005em]",
    "transition-[background-color,border-color,color,transform,opacity] duration-150",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
    "disabled:pointer-events-none disabled:opacity-50",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  icon,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
      {loading ? <span className="sr-only">Memproses</span> : null}
    </button>
  );
}
