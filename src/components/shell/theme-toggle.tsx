"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/components/ui/cn";

export function ThemeToggle({ className, tone = "default" }: { className?: string; tone?: "default" | "inverse" }) {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  }, []);

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("ssh-theme", next);
    } catch {
      // Storage can be unavailable in private mode; the toggle still works for this page.
    }
  };

  const isDark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
      aria-pressed={isDark}
      className={cn(
        "grid size-10 place-items-center rounded-control border transition-colors",
        tone === "inverse"
          ? "border-white/15 text-white/80 hover:bg-white/10 hover:text-white"
          : "border-border bg-surface text-muted hover:bg-surface-2 hover:text-text",
        className,
      )}
    >
      {isDark ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
    </button>
  );
}
