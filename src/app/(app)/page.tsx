"use client";

import { useSession } from "@/components/shell/session-provider";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { TeacherDashboard } from "@/components/dashboard/teacher-dashboard";
import { StudentDashboard } from "@/components/dashboard/student-dashboard";
import { PageSkeleton } from "@/components/ui/skeleton";

export default function HomePage() {
  const { session } = useSession();
  if (!session) return <PageSkeleton />;
  if (session.school.role === "admin") return <AdminDashboard />;
  if (session.school.role === "teacher") return <TeacherDashboard />;
  return <StudentDashboard />;
}
