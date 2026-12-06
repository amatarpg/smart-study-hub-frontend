import { initials } from "@/lib/format";
import { cn } from "./cn";

const SIZES = {
  sm: "size-7 text-[0.625rem]",
  md: "size-9 text-meta",
  lg: "size-12 text-body",
};

export function Avatar({
  name,
  size = "md",
  className,
}: {
  name?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full border border-accent/15 bg-accent-soft font-semibold uppercase tracking-wide text-accent-ink",
        SIZES[size],
        className,
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
