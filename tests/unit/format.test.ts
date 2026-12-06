import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clock,
  countdown,
  firstName,
  formatDate,
  formatDateTime,
  formatScore,
  fromLocalInput,
  initials,
  relativeTime,
  roleLabel,
  roleShort,
  statusLabel,
  toLocalInput,
} from "@/lib/format";

const NOW = new Date("2026-12-06T10:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("date formatting", () => {
  it("formats a local timestamp without shifting the day", () => {
    expect(formatDate("2026-12-06T12:00:00")).toBe("6 Des 2026");
  });

  it("returns an em dash for empty and unparseable values", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate("")).toBe("—");
    expect(formatDate("not-a-date")).toBe("—");
    expect(formatDateTime("not-a-date")).toBe("—");
  });
});

describe("countdown", () => {
  it("shows minutes under one hour", () => {
    expect(countdown(new Date(NOW.getTime() + 5 * 60_000).toISOString())).toBe("5 menit");
  });

  it("shows hours and minutes under one day", () => {
    expect(countdown(new Date(NOW.getTime() + 90 * 60_000).toISOString())).toBe("1 jam 30 menit");
  });

  it("shows days and hours from one day up", () => {
    expect(countdown(new Date(NOW.getTime() + (2 * 24 + 3) * 3_600_000).toISOString())).toBe(
      "2 hari 3 jam",
    );
  });

  it("treats the deadline instant and the past as finished", () => {
    expect(countdown(NOW.toISOString())).toBe("Berakhir");
    expect(countdown(new Date(NOW.getTime() - 60_000).toISOString())).toBe("Berakhir");
  });

  it("returns an em dash for missing or invalid targets", () => {
    expect(countdown(null)).toBe("—");
    expect(countdown("not-a-date")).toBe("—");
  });
});

describe("relativeTime", () => {
  it("describes past and future moments", () => {
    expect(relativeTime(NOW.toISOString())).toBe(
      new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" }).format(0, "minute"),
    );
    expect(relativeTime(new Date(NOW.getTime() - 5 * 60_000).toISOString())).toBe("5 menit yang lalu");
    expect(relativeTime(new Date(NOW.getTime() + 2 * 3_600_000).toISOString())).toBe("dalam 2 jam");
    expect(relativeTime(new Date(NOW.getTime() - 3 * 86_400_000).toISOString())).toBe("3 hari yang lalu");
  });

  it("falls back to months beyond thirty days", () => {
    expect(relativeTime(new Date(NOW.getTime() - 60 * 86_400_000).toISOString())).toBe(
      "2 bulan yang lalu",
    );
  });

  it("returns an em dash for invalid input", () => {
    expect(relativeTime("not-a-date")).toBe("—");
  });
});

describe("labels and values", () => {
  it("builds initials and first names", () => {
    expect(initials("Andi Pratama")).toBe("AP");
    expect(initials("  bella   wijaya  ")).toBe("BW");
    expect(initials(null)).toBe("?");
    expect(firstName("  Citra Lestari ")).toBe("Citra");
    expect(firstName(null)).toBe("");
  });

  it("maps roles", () => {
    expect(roleLabel("admin")).toBe("Admin sekolah");
    expect(roleLabel("teacher")).toBe("Guru");
    expect(roleLabel("student")).toBe("Siswa");
    expect(roleLabel("other")).toBe("Pengguna");
    expect(roleShort(undefined)).toBe("—");
  });

  it("maps known statuses and humanises unknown ones", () => {
    expect(statusLabel("in_progress")).toBe("Sedang dikerjakan");
    expect(statusLabel("some_new_state")).toBe("some new state");
    expect(statusLabel(null)).toBe("—");
  });

  it("formats scores with Indonesian separators and keeps invalid text", () => {
    expect(formatScore(85.5)).toBe("85,5");
    expect(formatScore("0")).toBe("0");
    expect(formatScore("")).toBe("—");
    expect(formatScore("abc")).toBe("abc");
  });

  it("round-trips local datetime inputs to ISO", () => {
    const iso = "2026-12-06T10:30:00.000Z";
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
    expect(toLocalInput(null)).toBe("");
    expect(toLocalInput("not-a-date")).toBe("");
    expect(fromLocalInput("not-a-date")).toBeNull();
  });

  it("clamps the exam clock to zero", () => {
    expect(clock(0)).toBe("00:00");
    expect(clock(59.9)).toBe("00:59");
    expect(clock(60)).toBe("01:00");
    expect(clock(3661)).toBe("1:01:01");
    expect(clock(-30)).toBe("00:00");
  });
});
