"use client";

import {
  AlertTriangle,
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  LibraryBig,
  Loader2,
  LockKeyhole,
  LogOut,
  Menu,
  ScrollText,
  UserCog,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { LogoMark, Wordmark } from "@/components/brand";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { useSession } from "@/components/shell/session-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonClass, Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Modal } from "@/components/ui/modal";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { roleLabel } from "@/lib/format";
import type { Role } from "@/lib/types";

interface NavItem {
  href: string;
  label: string;
  studentLabel?: string;
  icon: LucideIcon;
  roles: Role[];
}

const ALL: Role[] = ["admin", "teacher", "student"];

const NAV: NavItem[] = [
  { href: "/", label: "Ringkasan", icon: LayoutDashboard, roles: ALL },
  { href: "/katalog", label: "Katalog akademik", icon: LibraryBig, roles: ["admin", "teacher"] },
  { href: "/direktori", label: "Direktori sekolah", icon: Users, roles: ["admin"] },
  {
    href: "/ujian",
    label: "Ujian & soal",
    studentLabel: "Ujian saya",
    icon: ClipboardList,
    roles: ALL,
  },
  { href: "/laporan", label: "Laporan & statistik", icon: BarChart3, roles: ["admin", "teacher"] },
  { href: "/pengguna", label: "Pengguna & akses", icon: UserCog, roles: ["admin"] },
  { href: "/audit", label: "Jejak audit", icon: ScrollText, roles: ["admin"] },
  { href: "/akun", label: "Akun & sekolah", icon: UserRound, roles: ALL },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({
  item,
  pathname,
  tone,
  label,
  onNavigate,
}: {
  item: NavItem;
  pathname: string;
  tone: "dark" | "light";
  label: string;
  onNavigate?: () => void;
}) {
  const active = isActive(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-11 items-center gap-3 rounded-control px-3 text-label font-medium transition-colors",
        tone === "dark"
          ? active
            ? "bg-white/[0.09] text-white"
            : "text-[#9da0a6] hover:bg-white/[0.05] hover:text-white"
          : active
            ? "bg-accent-soft text-accent-ink"
            : "text-muted hover:bg-surface-2 hover:text-text",
      )}
    >
      {active ? (
        <span
          className={cn(
            "absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-accent",
            tone === "light" && "hidden",
          )}
          aria-hidden
        />
      ) : null}
      <Icon
        className={cn(
          "size-[18px] shrink-0",
          tone === "dark"
            ? active
              ? "text-accent"
              : "text-white/40 group-hover:text-white/70"
            : active
              ? "text-accent"
              : "text-muted-2",
        )}
        aria-hidden
      />
      <span className="truncate">{label}</span>
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { session, status, error, reload, logout } = useSession();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  if (status === "loading") {
    return (
      <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
        <div className="hidden bg-sidebar lg:block" aria-hidden />
        <div className="px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1240px]">
            <PageSkeleton rows={5} />
          </div>
        </div>
      </div>
    );
  }

  if (status === "expired") {
    return (
      <SessionState
        icon={<LockKeyhole className="size-5" aria-hidden />}
        title="Sesi Anda berakhir"
        description="Demi keamanan, sesi ditutup setelah tidak aktif. Masuk kembali untuk melanjutkan pekerjaan."
        action={
          <Link href="/login" className={buttonClass("primary")}>
            Masuk kembali
          </Link>
        }
      />
    );
  }

  if (status === "error" || !session) {
    return (
      <SessionState
        icon={<AlertTriangle className="size-5" aria-hidden />}
        title="Ruang kerja belum bisa dimuat"
        description={error ?? "Terjadi kesalahan saat memuat sesi."}
        action={
          <Button variant="primary" onClick={() => void reload()} icon={<Loader2 className="size-4" aria-hidden />}>
            Coba lagi
          </Button>
        }
      />
    );
  }

  const role = session.school.role;
  const items = NAV.filter((item) => item.roles.includes(role));
  const labelFor = (item: NavItem) => (role === "student" && item.studentLabel ? item.studentLabel : item.label);
  const activeItem = items.find((item) => isActive(pathname, item.href));
  const mobileHrefs =
    role === "admin"
      ? ["/", "/katalog", "/ujian", "/direktori"]
      : role === "teacher"
        ? ["/", "/katalog", "/ujian", "/akun"]
        : ["/", "/ujian", "/akun"];
  const mobileItems = mobileHrefs
    .map((href) => items.find((item) => item.href === href))
    .filter((item): item is NavItem => Boolean(item));

  return (
    <div className="flex h-dvh flex-col overflow-hidden lg:grid lg:h-auto lg:min-h-dvh lg:grid-cols-[264px_1fr] lg:overflow-visible">
      <aside className="sticky top-0 hidden h-dvh flex-col bg-sidebar text-white lg:flex">
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-5 py-5">
          <LogoMark size={34} />
          <Wordmark tone="light" />
        </div>

        <div className="px-4 pb-2 pt-4">
          <p className="px-1 text-[0.625rem] font-semibold uppercase tracking-[0.14em] text-[#91949b]">
            Sekolah aktif
          </p>
          <div className="mt-2 flex items-center gap-2.5 rounded-control bg-white/[0.05] px-3 py-2.5 ring-1 ring-white/[0.08]">
            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-accent/20 text-meta font-bold text-accent-on-dark">
              {session.school.code.slice(0, 2)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-label font-semibold leading-tight text-white">
                {session.school.name}
              </p>
              <p className="mt-0.5 text-[0.6875rem] text-[#91949b]">
                {session.school.level} · {roleLabel(role)}
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="Navigasi utama">
          <ul className="space-y-1">
            {items.map((item) => (
              <li key={item.href}>
                <NavLink item={item} pathname={pathname} tone="dark" label={labelFor(item)} />
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-white/[0.08] p-3">
          <div className="flex items-center gap-2.5 rounded-control px-2 py-1.5">
            <Avatar name={session.user.full_name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-label font-semibold leading-tight text-white">
                {session.user.full_name}
              </p>
              <p className="truncate text-[0.6875rem] text-[#91949b]">{session.user.email}</p>
            </div>
            <ThemeToggle tone="inverse" className="size-9 border-white/10" />
            <button
              type="button"
              onClick={() => void logout()}
              className="grid size-9 place-items-center rounded-control border border-white/10 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Keluar dari akun"
            >
              <LogOut className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto lg:min-h-dvh lg:overflow-visible">
        <header className="relative z-30 border-b bg-bg/85 backdrop-blur lg:sticky lg:top-0">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="grid size-11 shrink-0 place-items-center rounded-control border bg-surface text-muted lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="size-5" aria-hidden />
            </button>
            <div className="lg:hidden">
              <Wordmark />
            </div>
            <div className="hidden min-w-0 lg:block">
              <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
                Ruang kerja
              </p>
              <p className="truncate text-label font-semibold text-heading">
                {activeItem ? labelFor(activeItem) : "Smart Study Hub"}
              </p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <span className="hidden items-center gap-2 rounded-full border bg-surface px-3 py-1.5 text-meta text-muted md:inline-flex">
                <span className="size-1.5 rounded-full bg-accent" aria-hidden />
                {session.school.code} · {session.school.level}
              </span>
              <ThemeToggle />
              <Link
                href="/akun"
                className="hidden rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:block"
                aria-label="Buka akun dan sekolah"
              >
                <Avatar name={session.user.full_name} />
              </Link>
            </div>
          </div>
        </header>

        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1240px] flex-1 px-4 pb-8 pt-6 outline-none sm:px-6 lg:px-8 lg:pb-12 lg:pt-8"
        >
          {children}
        </main>
      </div>

      <nav
        className="shrink-0 border-t bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="Navigasi utama"
      >
        <ul className={cn("mx-auto flex", mobileItems.length > 3 ? "max-w-md" : "max-w-xs")}>
          {mobileItems.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <li key={item.href} className="flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium transition-colors",
                    active ? "text-accent" : "text-muted",
                  )}
                >
                  {active ? (
                    <span className="absolute top-0 h-[2px] w-8 rounded-full bg-accent" aria-hidden />
                  ) : null}
                  <Icon className="size-5" aria-hidden />
                  {labelFor(item).split(" ")[0]}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <Modal
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title="Menu ruang kerja"
        description={`${session.school.name} · ${roleLabel(role)}`}
        variant="drawer"
      >
        <div className="flex h-full min-h-0 flex-col">
          <div className="rounded-control border bg-surface-2/60 p-3">
            <div className="flex items-center gap-2.5">
              <Avatar name={session.user.full_name} />
              <div className="min-w-0">
                <p className="truncate text-label font-semibold text-heading">{session.user.full_name}</p>
                <p className="truncate text-meta text-muted">{session.user.email}</p>
              </div>
            </div>
            <div className="mt-2">
              <Badge tone="accent">{roleLabel(role)}</Badge>
            </div>
          </div>

          <nav className="mt-4 flex-1" aria-label="Menu lengkap">
            <ul className="space-y-1">
              {items.map((item) => (
                <li key={item.href}>
                  <NavLink
                    item={item}
                    pathname={pathname}
                    tone="light"
                    label={labelFor(item)}
                    onNavigate={() => setMenuOpen(false)}
                  />
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-4 flex items-center gap-2 border-t pt-4">
            <Button variant="secondary" className="flex-1" onClick={() => void logout()} icon={<LogOut className="size-4" aria-hidden />}>
              Keluar
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </Modal>
    </div>
  );
}

function SessionState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh place-items-center bg-bg px-4">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto flex items-center justify-center gap-2">
          <LogoMark size={36} />
          <span className="font-display text-body font-bold text-heading">Smart Study Hub</span>
        </div>
        <div className="card mt-6 p-6">
          <span className="mx-auto grid size-11 place-items-center rounded-panel bg-surface-2 text-muted">
            {icon}
          </span>
          <h1 className="mt-4 text-h3 font-semibold">{title}</h1>
          <p className="mt-2 text-label text-muted">{description}</p>
          <div className="mt-5 flex justify-center">{action}</div>
        </div>
        <p className="mt-4 text-meta text-muted-2">Sesi aman · cookie httpOnly</p>
      </div>
    </div>
  );
}
