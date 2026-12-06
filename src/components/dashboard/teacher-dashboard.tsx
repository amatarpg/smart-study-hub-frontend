"use client";

import { ArrowRight, BookOpen, ClipboardList, Layers, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DashboardHero, ListRow, MiniEmpty, TaskQueue, type QueueStep } from "@/components/dashboard/shared";
import { useSession } from "@/components/shell/session-provider";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Stat } from "@/components/ui/progress";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useApi } from "@/lib/hooks";
import {
  formatDate,
  formatDateTime,
  formatLongDate,
  firstName,
  periodLabel,
  statusLabel,
  statusTone,
} from "@/lib/format";
import type { Assignment, ClassExam, ClassRoom, Group, Period, Subject } from "@/lib/types";

export function TeacherDashboard() {
  const { session } = useSession();
  const [today, setToday] = useState("Ruang kerja hari ini");
  const [greeting, setGreeting] = useState("Selamat datang");

  useEffect(() => {
    const now = new Date();
    setToday(formatLongDate(now));
    const hour = now.getHours();
    setGreeting(hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 19 ? "Selamat sore" : "Selamat malam");
  }, []);

  const periods = useApi<Period[]>("academic-periods?limit=100");
  const classes = useApi<ClassRoom[]>("classes?limit=100");
  const subjects = useApi<Subject[]>("subjects?limit=100");

  const openPeriod = useMemo(() => {
    const rows = periods.data ?? [];
    return rows.find((row) => row.status === "open") ?? rows[0] ?? null;
  }, [periods.data]);

  const assignments = useApi<Assignment[]>(
    openPeriod ? `teaching-assignments?period_id=${openPeriod.id}&limit=100` : null,
  );
  const groups = useApi<Group[]>(
    openPeriod ? `coordination-groups?period_id=${openPeriod.id}&limit=100` : null,
  );
  const exams = useApi<ClassExam[]>(
    openPeriod ? `class-exams?period_id=${openPeriod.id}&limit=100` : null,
  );

  if (!session) return <PageSkeleton />;
  if (periods.loading && !periods.data) return <PageSkeleton rows={4} />;
  if (periods.error) return <ErrorState message={periods.error} onRetry={periods.refetch} />;

  const classMap = new Map((classes.data ?? []).map((row) => [row.id, row]));
  const subjectMap = new Map((subjects.data ?? []).map((row) => [row.id, row]));
  const assignmentRows = assignments.data ?? [];
  const groupRows = groups.data ?? [];
  const examRows = exams.data ?? [];
  const drafts = examRows.filter((row) => row.state === "draft");
  const ownedGroups = groupRows.filter((row) => row.coordinator_id === session.user.id);
  const gradedReady = examRows.filter(
    (row) =>
      row.state === "published" &&
      !row.results_released_at &&
      new Date(row.ends_at).getTime() < Date.now(),
  );

  const steps: QueueStep[] = [];
  if (!openPeriod) {
    steps.push({
      key: "period",
      title: "Semester belum terbuka",
      description: "Minta admin sekolah membuka semester agar kelas dan ujian bisa berjalan.",
      href: "/katalog?tab=semester",
      cta: "Lihat",
    });
  }
  if (openPeriod && assignmentRows.length === 0) {
    steps.push({
      key: "assignment",
      title: "Belum ada penugasan mengajar",
      description: "Admin perlu menautkan Anda ke kelas dan mata pelajaran semester ini.",
      href: "/katalog?tab=penugasan",
      cta: "Lihat",
    });
  }
  if (drafts.length > 0) {
    steps.push({
      key: "draft-exam",
      title: `${drafts.length} ujian masih draf`,
      description: "Periksa jadwal dan peserta, lalu terbitkan saat siap.",
      href: "/ujian",
      cta: "Terbitkan",
    });
  }
  if (ownedGroups.length > 0) {
    steps.push({
      key: "review",
      title: "Tinjau soal kelompok koordinasi",
      description: `Anda koordinator ${ownedGroups.length} kelompok. Soal yang diajukan menunggu keputusan.`,
      href: "/ujian?tab=soal",
      cta: "Tinjau",
    });
  }
  if (gradedReady.length > 0) {
    steps.push({
      key: "release",
      title: `${gradedReady.length} ujian siap dirilis hasilnya`,
      description: "Rilis hasil setelah seluruh esai dinilai dan waktu ujian berakhir.",
      href: "/ujian",
      cta: "Rilis",
    });
  }

  const nextExam = [...examRows]
    .filter((row) => new Date(row.ends_at).getTime() > Date.now())
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())[0];

  return (
    <div className="space-y-6">
      <DashboardHero
        eyebrow={`${today} · ${session.school.name}`}
        title={`${greeting}, ${firstName(session.user.full_name)}.`}
        description={
          openPeriod
            ? `${assignmentRows.length} kelas diampu dan ${groupRows.length} kelompok koordinasi pada ${periodLabel(openPeriod)}.`
            : "Belum ada semester terbuka. Anda masih bisa meninjau katalog dan bank soal lama."
        }
        actions={
          <>
            <Link href="/ujian" className={buttonClass("primary")}>
              Buka ujian & soal
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href="/katalog" className={buttonClass("secondary")}>
              Lihat katalog
            </Link>
          </>
        }
        aside={
          <div className="w-full max-w-xs rounded-panel border bg-surface/90 p-4 shadow-soft">
            <p className="text-meta font-semibold uppercase tracking-[0.1em] text-muted">Ujian terdekat</p>
            {nextExam ? (
              <>
                <p className="mt-2 text-label font-semibold text-heading">
                  {classMap.get(nextExam.class_id)?.name ?? "Ujian kelas"}
                </p>
                <p className="mt-1 text-meta text-muted">{formatDateTime(nextExam.starts_at)}</p>
                <div className="mt-2">
                  <Badge tone={statusTone(nextExam.state)}>{statusLabel(nextExam.state)}</Badge>
                </div>
              </>
            ) : (
              <p className="mt-2 text-meta text-muted">Belum ada ujian terjadwal.</p>
            )}
          </div>
        }
      />

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Kelas diampu" value={assignmentRows.length} hint="Semester ini" icon={BookOpen} />
        <Stat label="Kelompok" value={groupRows.length} hint={`${ownedGroups.length} Anda koordinator`} icon={Users} />
        <Stat label="Ujian" value={examRows.length} hint={`${drafts.length} masih draf`} icon={ClipboardList} />
        <Stat label="Siap dirilis" value={gradedReady.length} hint="Menunggu rilis hasil" icon={Layers} />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <TaskQueue steps={steps} description="Tindakan yang mempercepat pekerjaan guru minggu ini." />

        <section className="card overflow-hidden">
          <div className="border-b px-5 py-4">
            <h2 className="text-h3 font-semibold">Kelas yang diampu</h2>
            <p className="mt-1 text-label text-muted">
              {openPeriod ? periodLabel(openPeriod) : "Belum ada semester"}
            </p>
          </div>
          <div className="px-5 py-2">
            {assignments.error ? (
              <ErrorState message={assignments.error} onRetry={assignments.refetch} compact />
            ) : assignmentRows.length === 0 ? (
              <div className="py-3">
                <MiniEmpty
                  title="Belum ada penugasan"
                  description="Penugasan mengajar dibuat admin pada tab Penugasan di katalog."
                />
              </div>
            ) : (
              <div className="divide-y">
                {assignmentRows.slice(0, 5).map((assignment) => (
                  <ListRow
                    key={assignment.id}
                    title={subjectMap.get(assignment.subject_id)?.name ?? "Mata pelajaran"}
                    meta={classMap.get(assignment.class_id)?.name ?? "Kelas"}
                    trailing={
                      <Badge tone={assignment.is_active ? "success" : "neutral"}>
                        {assignment.is_active ? "Aktif" : "Nonaktif"}
                      </Badge>
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="card overflow-hidden">
          <div className="border-b px-5 py-4">
            <h2 className="text-h3 font-semibold">Kelompok koordinasi</h2>
            <p className="mt-1 text-label text-muted">Bank soal dan modul dikelola per kelompok.</p>
          </div>
          <div className="px-5 py-2">
            {groups.error ? (
              <ErrorState message={groups.error} onRetry={groups.refetch} compact />
            ) : groupRows.length === 0 ? (
              <div className="py-3">
                <MiniEmpty
                  title="Belum ada kelompok"
                  description="Kelompok dibentuk admin per mapel dan tingkat, lalu koordinator ditunjuk."
                />
              </div>
            ) : (
              <div className="divide-y">
                {groupRows.slice(0, 5).map((group) => {
                  const subject = subjectMap.get(group.subject_id);
                  const isCoordinator = group.coordinator_id === session.user.id;
                  return (
                    <ListRow
                      key={group.id}
                      title={subject?.name ?? "Mata pelajaran"}
                      meta={`Tingkat ${group.grade_level}`}
                      trailing={
                        <Badge tone={isCoordinator ? "accent" : "neutral"}>
                          {isCoordinator ? "Koordinator" : "Anggota"}
                        </Badge>
                      }
                    />
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="border-b px-5 py-4">
            <h2 className="text-h3 font-semibold">Ujian semester</h2>
            <p className="mt-1 text-label text-muted">Jadwal dan status ujian kelas Anda.</p>
          </div>
          <div className="px-5 py-2">
            {exams.error ? (
              <ErrorState message={exams.error} onRetry={exams.refetch} compact />
            ) : examRows.length === 0 ? (
              <div className="py-3">
                <MiniEmpty
                  title="Belum ada ujian"
                  description="Susun modul dari bank soal, lalu buat ujian kelas pada tab ujian."
                  action={
                    <Link href="/ujian" className="text-meta font-semibold text-accent hover:underline">
                      Susun ujian
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="divide-y">
                {examRows.slice(0, 5).map((exam) => (
                  <ListRow
                    key={exam.id}
                    title={classMap.get(exam.class_id)?.name ?? "Ujian kelas"}
                    meta={`${formatDate(exam.starts_at)} · ${exam.duration_minutes} menit`}
                    trailing={<Badge tone={statusTone(exam.state)}>{statusLabel(exam.state)}</Badge>}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
