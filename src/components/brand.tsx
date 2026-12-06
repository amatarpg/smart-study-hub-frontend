import { cn } from "@/components/ui/cn";

export function LogoMark({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center", className)}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 32 32" width={size} height={size} role="presentation">
        <rect width="32" height="32" rx="9" fill="var(--accent)" />
        <path
          d="M8 11.3c2.65-1.45 5.3-1.45 8 0 2.7-1.45 5.35-1.45 8 0v9.4c-2.65-1.45-5.3-1.45-8 0-2.7-1.45-5.35-1.45-8 0v-9.4Z"
          fill="white"
          fillOpacity="0.94"
        />
        <path d="M16 11.6v9.1" stroke="var(--accent)" strokeWidth="1.4" />
      </svg>
    </span>
  );
}

export function Wordmark({ tone = "dark" }: { tone?: "dark" | "light" }) {
  return (
    <div className="min-w-0">
      <p
        className={cn(
          "font-display text-[0.95rem] font-bold leading-tight tracking-[-0.02em]",
          tone === "light" ? "text-white" : "text-heading",
        )}
      >
        Smart Study Hub
      </p>
      <p
        className={cn(
          "text-[0.6875rem] font-medium uppercase tracking-[0.14em]",
          tone === "light" ? "text-white/45" : "text-muted",
        )}
      >
        Ruang kerja sekolah
      </p>
    </div>
  );
}
