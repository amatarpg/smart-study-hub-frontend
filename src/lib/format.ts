import type { Period, Role } from "./types";

const dateFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });
const longDateFormatter = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const timeFormatter = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });
const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateFormatter.format(date);
}

export function formatLongDate(value: Date = new Date()): string {
  return longDateFormatter.format(value);
}

export function formatTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return timeFormatter.format(date);
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateTimeFormatter.format(date);
}

export function formatDateRange(start: string, end: string): string {
  return `${formatDate(start)} – ${formatDate(end)}`;
}

export function relativeTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const diff = date.getTime() - Date.now();
  const minutes = Math.round(diff / 60000);
  const formatter = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });
  if (Math.abs(minutes) < 60) return formatter.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return formatter.format(days, "day");
  return formatter.format(Math.round(days / 30), "month");
}

export function initials(name?: string | null): string {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function firstName(name?: string | null): string {
  return name?.trim().split(/\s+/)[0] ?? "";
}

export function roleLabel(role?: Role | string | null): string {
  if (role === "admin") return "Admin sekolah";
  if (role === "teacher") return "Guru";
  if (role === "student") return "Siswa";
  return "Pengguna";
}

export function roleShort(role?: Role | string | null): string {
  if (role === "admin") return "Admin";
  if (role === "teacher") return "Guru";
  if (role === "student") return "Siswa";
  return "—";
}

const STATUS_LABELS: Record<string, string> = {
  draft: "Draf",
  published: "Terbit",
  closed: "Ditutup",
  archived: "Diarsipkan",
  active: "Aktif",
  inactive: "Nonaktif",
  submitted: "Menunggu tinjauan",
  approved: "Disetujui",
  rejected: "Ditolak",
  in_progress: "Sedang dikerjakan",
  graded: "Dinilai",
  timed_out: "Waktu habis",
  promoted: "Naik kelas",
  retained: "Tinggal kelas",
  graduated: "Lulus",
  transferred: "Pindah",
  withdrawn: "Keluar",
  pending: "Menunggu",
};

export function statusLabel(status?: string | null): string {
  if (!status) return "—";
  return STATUS_LABELS[status] ?? status.replace(/_/g, " ");
}

export type StatusTone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";

export function statusTone(status?: string | null): StatusTone {
  switch (status) {
    case "approved":
    case "published":
    case "active":
    case "graded":
    case "graduated":
      return "success";
    case "draft":
    case "closed":
    case "archived":
    case "inactive":
    case "withdrawn":
      return "neutral";
    case "submitted":
    case "in_progress":
    case "pending":
      return "warning";
    case "rejected":
      return "danger";
    case "promoted":
    case "retained":
    case "transferred":
      return "info";
    default:
      return "neutral";
  }
}

export function periodLabel(period?: Period | null): string {
  if (!period) return "—";
  return `Semester ${period.semester} · ${period.year_start}/${period.year_start + 1}`;
}

export function semesterLabel(period?: Period | null): string {
  return period ? `Semester ${period.semester}` : "Semester belum diatur";
}

export function toLocalInput(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function formatScore(score?: string | number | null): string {
  if (score === null || score === undefined || score === "") return "—";
  const value = typeof score === "number" ? score : Number(score);
  if (Number.isNaN(value)) return String(score);
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(value);
}

export function countdown(target?: string | null): string {
  if (!target) return "—";
  const diff = new Date(target).getTime() - Date.now();
  if (Number.isNaN(diff)) return "—";
  if (diff <= 0) return "Berakhir";
  const totalMinutes = Math.floor(diff / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days} hari ${hours} jam`;
  if (hours > 0) return `${hours} jam ${minutes} menit`;
  return `${minutes} menit`;
}

export function clock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
