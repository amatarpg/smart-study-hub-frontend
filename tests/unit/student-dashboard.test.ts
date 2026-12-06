import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) =>
    React.createElement("a", { href, ...rest }, children),
}));

vi.mock("@/components/shell/session-provider", () => ({
  useSession: () => ({
    session: {
      user: {
        id: "user-1",
        full_name: "Andi Pratama",
        email: "s1@demo.sshf",
        is_active: true,
        is_platform_admin: false,
      },
      school: { id: "school-1", name: "SMA Demo SSHF", code: "DEMO", level: "SMA", role: "student" },
      schools: [],
      capabilities: { grade_levels: [10], expertise_programs: false },
    },
    status: "ready",
    error: null,
    reload: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

vi.mock("@/lib/hooks", () => ({
  useApi: (path: string | null) => {
    if (path === "student/profile") {
      return {
        data: {
          id: "student-1",
          school_id: "school-1",
          user_id: "user-1",
          student_number: "2026001",
          nisn: null,
          admitted_on: "2026-12-05",
          previous_school: null,
          graduation_grade: 12,
          status: "active",
          graduated_on: null,
        },
        error: null,
        loading: false,
      };
    }
    return { data: [], error: null, loading: false };
  },
}));

import { StudentDashboard } from "@/components/dashboard/student-dashboard";

describe("StudentDashboard", () => {
  it("renders when the student profile has no member object", () => {
    const html = renderToStaticMarkup(React.createElement(StudentDashboard));
    expect(html).toContain("Andi Pratama");
    expect(html).toContain("Hasil dirilis");
  });
});
