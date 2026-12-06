"use client";

import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ClipboardList,
  GraduationCap,
  Layers,
  School,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DashboardHero, ListRow, MiniEmpty, TaskQueue, type QueueStep } from "@/components/dashboard/shared";
import { useSession } from "@/components/shell/session-provider";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { ProgressRing } from "@/components/ui/progress";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { Stat } from "@/components/ui/progress";
import { useApi } from "@/lib/hooks";
import {
  formatDate,
  formatDateRange,
  formatLongDate,
  formatTime,
  firstName,
  periodLabel,
  relativeTime,
  statusLabel,
  statusTone,
} from "@/lib/format";
import type {
  Assignment,
  AuditEntry,
  ClassExam,
  ClassRoom,
  Enrollment,
  Offering,
  Period,
  Student,
  Subject,
  Teacher,
  Year,
} from "@/lib/types";

const AUDIT_LABELS: Record<string, string> = {
  "academic_year.created": "Tahun ajaran dibuat",
  "academic_year.updated": "Tahun ajaran diperbarui",
  "period.created": "Semester dibuat",
  "period.updated": "Semester diperbarui",
  "period.closed": "Semester ditutup",
  "period.deleted": "Semester dihapus",
  "subject.created": "Mata pelajaran dibuat",
  "subject.updated": "Mata pelajaran diperbarui",
  "subject.deleted": "Mata pelajaran dihapus",
  "class.created": "Kelas dibuat",
  "class.updated": "Kelas diperbarui",
  "class_offering.saved": "Rombel disimpan",
  "student.created": "Siswa didaftarkan",
  "student.enrolled": "Siswa ditempatkan",
  "teacher.created": "Guru didaftarkan",
  "member.created": "Anggota sekolah dibuat",
  "teaching_assignment.created": "Penugasan mengajar dibuat",
  "teaching_assignment.status": "Status penugasan diubah",
  "coordinator.appointed": "Koordinator ditetapkan",
  "question.created": "Soal dibuat",
  "question.edited": "Soal diperbarui",
  "question.submitted": "Soal diajukan",
  "module.created": "Modul dibuat",
  "module.edited": "Modul diperbarui",
  "exam.published": "Ujian diterbitkan",
  "exam.rescheduled": "Jadwal ujian diubah",
  "exam.results_released": "Hasil ujian dirilis",
  "exam.started": "Ujian mulai dikerjakan",
  "exam.submitted": "Ujian dikumpulkan",
};

export function auditLabel(action: string): string {
  return AUDIT_LABELS[action] ?? action.replace(/[._]/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export function AdminDashboard() {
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
  const years = useApi<Year[]>("academic-years?limit=100");
  const subjects = useApi<Subject[]>("subjects?limit=100");
  const classes = useApi<ClassRoom[]>("classes?limit=100");
  const teachers = useApi<Teacher[]>("teachers?limit=100");
  const students = useApi<Student[]>("students?limit=100");

  const openPeriod = useMemo(() => {
    const rows = periods.data ?? [];
    return rows.find((row) => row.status === "open") ?? rows[0] ?? null;
  }, [periods.data]);

  const offerings = useApi<Offering[]>(
    openPeriod ? `class-offerings?period_id=${openPeriod.id}&limit=100` : null,
  );
  const exams = useApi<ClassExam[]>(
    openPeriod ? `class-exams?period_id=${openPeriod.id}&limit=100` : null,
  );
  const enrollments = useApi<Enrollment[]>(
    openPeriod ? `student-enrollments?period_id=${openPeriod.id}&limit=100` : null,
  );
  const assignments = useApi<Assignment[]>(
    openPeriod ? `teaching-assignments?period_id=${openPeriod.id}&limit=100` : null,
  );
  const audit = useApi<AuditEntry[]>("academic-audit?limit=6");

  const core = [periods, years, subjects, classes, teachers, students];
  const loading = core.some((query) => query.loading && !query.data);
  const coreError = core.map((query) => query.error).find(Boolean);
  const retryAll = () => core.forEach((query) => query.refetch());

  if (!session) return <PageSkeleton />;
  if (loading) return <PageSkeleton rows={5} />;
  if (coreError) return <ErrorState message={coreError} onRetry={retryAll} />;

  const classMap = new Map((classes.data ?? []).map((row) => [row.id, row]));
  const subjectMap = new Map((subjects.data ?? []).map((row) => [row.id, row]));
  const assignmentMap = new Map((assignments.data ?? []).map((row) => [row.id, row]));
  const yearMap = new Map((years.data ?? []).map((row) => [row.year_start, row]));

  const subjectCount = subjects.data?.length ?? 0;
  const classCount = classes.data?.length ?? 0;
  const teacherCount = teachers.data?.length ?? 0;
  const studentCount = students.data?.length ?? 0;
  const offeringCount = offerings.data?.length ?? 0;
  const enrollmentCount = enrollments.data?.length ?? 0;
  const examRows = exams.data ?? [];
  const publishedExams = examRows.filter((row) => row.state === "published");

  const steps: QueueStep[] = [
    {
      key: "year",
      title: "Buat tahun ajaran",
      description: "Tahun ajaran menjadi induk semua semester dan kelas.",
      href: "/katalog?tab=tahun",
      cta: "Buat",
    },
    {
      key: "period",
      title: "Buka semester",
      description: "Tetapkan tanggal mulai dan selesai semester berjalan.",
      href: "/katalog?tab=semester",
      cta: "Atur",
    },
    {
      key: "subject",
      title: "Daftarkan mata pelajaran",
      description: "Mata pelajaran dipakai saat menyusun penugasan dan bank soal.",
      href: "/katalog?tab=mapel",
      cta: "Tambah",
    },
    {
      key: "class",
      title: "Buat kelas",
      description: "Kelas adalah wadah siswa, misalnya 10A atau 11 IPA 2.",
      href: "/katalog?tab=kelas",
      cta: "Buat",
    },
    {
      key: "teacher",
      title: "Daftarkan guru",
      description: "Guru pengampu dan koordinator diambil dari direktori ini.",
      href: "/direktori?tab=guru",
      cta: "Daftarkan",
    },
    {
      key: "student",
      title: "Daftarkan siswa",
      description: "Akun siswa dibuat sekali, lalu ditempatkan ke kelas tiap semester.",
      href: "/direktori?tab=siswa",
      cta: "Daftarkan",
    },
    {
      key: "offering",
      title: "Susun rombel semester",
      description: "Rombel menghubungkan kelas dengan wali kelas pada semester ini.",
      href: "/katalog?tab=rombel",
      cta: "Susun",
    },
    {
      key: "enrollment",
      title: "Tempatkan siswa di kelas",
      description: "Hanya siswa yang ditempatkan yang masuk daftar peserta ujian.",
      href: "/direktori?tab=siswa",
      cta: "Tempatkan",
    },
    {
      key: "exam",
      title: "Terbitkan ujian pertama",
      description: "Susun modul dari bank soal, lalu jadwalkan ujian kelas.",
      href: "/ujian",
      cta: "Susun",
    },
  ].filter((step) => {
    if (step.key === "year") return (years.data?.length ?? 0) === 0;
    if (step.key === "period") return !openPeriod;
    if (step.key === "subject") return subjectCount === 0;
    if (step.key === "class") return classCount === 0;
    if (step.key === "teacher") return teacherCount === 0;
    if (step.key === "student") return studentCount === 0;
    if (step.key === "offering") return offeringCount === 0;
    if (step.key === "enrollment") return enrollmentCount === 0;
    return publishedExams.length === 0;
  });

  const totalSteps = 9;
  const doneSteps = totalSteps - steps.length;
  const nextStep = steps[0];

  const description = steps.length
    ? `${doneSteps} dari ${totalSteps} langkah semester siap. Berikutnya: ${nextStep.title.toLowerCase()}.`
    : `Semua ${totalSteps} langkah semester siap. ${examRows.length} ujian tercatat, ${publishedExams.length} sudah terbit.`;

  const sortedExams = [...examRows].sort(
    (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
  );

  return (
    <div className="space-y-6">
      <DashboardHero
        eyebrow={`${today} · ${session.school.name}`}
        title={`${greeting}, ${firstName(session.user.full_name)}.`}
        description={description}
        actions={
          <>
            <Link href={steps[0]?.href ?? "/ujian"} className={buttonClass("primary")}>
              {steps[0]?.cta ?? "Kelola ujian"}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href="/katalog" className={buttonClass("secondary")}>
              Buka katalog
            </Link>
          </>
        }
        aside={
          <div className="flex items-center gap-4 rounded-panel border bg-surface/90 p-4 shadow-soft">
            <ProgressRing value={doneSteps} total={totalSteps} size={96} label="Kesiapan semester" />
            <div className="max-w-[10rem]">
              <p className="text-label font-semibold text-heading">Kesiapan semester</p>
              <p className="mt-1 text-meta text-muted">
                {openPeriod ? periodLabel(openPeriod) : "Belum ada semester terbuka"}
              </p>
            </div>
          </div>
        }
      />

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Mata pelajaran" value={subjectCount} hint="Di katalog akademik" icon={BookOpen} />
        <Stat label="Kelas" value={classCount} hint={`${offeringCount} rombel semester ini`} icon={School} />
        <Stat label="Guru" value={teacherCount} hint="Terdaftar di direktori" icon={Users} />
        <Stat label="Siswa" value={studentCount} hint={`${enrollmentCount} ditempatkan`} icon={GraduationCap} />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <TaskQueue steps={steps} />

        <section className="card overflow-hidden">
          <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
            <div>
              <h2 className="text-h3 font-semibold">Papan ujian</h2>
              <p className="mt-1 text-label text-muted">
                {openPeriod ? periodLabel(openPeriod) : "Semester belum diatur"}
              </p>
            </div>
            <Link href="/ujian" className="text-meta font-semibold text-accent hover:underline">
              Kelola
            </Link>
          </div>
          <div className="px-5 py-2">
            {exams.loading && !exams.data ? (
              <div className="space-y-2 py-3">
                <div className="skeleton h-10 w-full" />
                <div className="skeleton h-10 w-full" />
              </div>
            ) : exams.error ? (
              <ErrorState message={exams.error} onRetry={exams.refetch} compact />
            ) : sortedExams.length === 0 ? (
              <div className="py-3">
                <MiniEmpty
                  title="Belum ada ujian semester ini"
                  description="Ujian muncul setelah modul diterbitkan dan jadwal dibuat."
                  action={
                    <Link href="/ujian" className="text-meta font-semibold text-accent hover:underline">
                      Susun ujian
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="divide-y">
                {sortedExams.slice(0, 4).map((exam) => {
                  const classroom = classMap.get(exam.class_id);
                  const assignment = assignmentMap.get(exam.assignment_id);
                  const subject = assignment ? subjectMap.get(assignment.subject_id) : undefined;
                  return (
                    <ListRow
                      key={exam.id}
                      leading={
                        <span className="grid size-9 place-items-center rounded-control bg-surface-2 text-muted">
                          <ClipboardList className="size-4" aria-hidden />
                        </span>
                      }
                      title={subject?.name ?? classroom?.name ?? "Ujian kelas"}
                      meta={`${classroom?.name ?? "Kelas"} · ${formatDate(exam.starts_at)} ${formatTime(exam.starts_at)}`}
                      trailing={<Badge tone={statusTone(exam.state)}>{statusLabel(exam.state)}</Badge>}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="card overflow-hidden">
          <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
            <div>
              <h2 className="text-h3 font-semibold">Semester berjalan</h2>
              <p className="mt-1 text-label text-muted">Tahun ajaran dan rentang tanggal</p>
            </div>
            <CalendarDays className="size-4 text-muted" aria-hidden />
          </div>
          <div className="px-5 py-4">
            {openPeriod ? (
              <dl className="space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-label text-muted">Tahun ajaran</dt>
                  <dd className="text-label font-semibold text-heading">
                    {yearMap.get(openPeriod.year_start)?.label ?? `${openPeriod.year_start}/${openPeriod.year_start + 1}`}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-label text-muted">Semester</dt>
                  <dd className="text-label font-semibold text-heading">Semester {openPeriod.semester}</dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-label text-muted">Rentang</dt>
                  <dd className="text-label font-semibold text-heading">
                    {formatDateRange(openPeriod.starts_on, openPeriod.ends_on)}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-label text-muted">Status</dt>
                  <dd><Badge tone={statusTone(openPeriod.status)}>{statusLabel(openPeriod.status)}</Badge></dd>
                </div>
              </dl>
            ) : (
              <MiniEmpty
                title="Belum ada semester"
                description="Buat semester agar rombel, penugasan, dan ujian bisa disusun."
                action={
                  <Link href="/katalog?tab=semester" className={buttonClass("secondary", "sm")}>
                    Atur semester
                  </Link>
                }
              />
            )}
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
            <div>
              <h2 className="text-h3 font-semibold">Jejak terakhir</h2>
              <p className="mt-1 text-label text-muted">Perubahan administrasi terbaru</p>
            </div>
            <Link href="/audit" className="text-meta font-semibold text-accent hover:underline">
              Semua
            </Link>
          </div>
          <div className="px-5 py-2">
            {audit.loading && !audit.data ? (
              <div className="space-y-2 py-3">
                <div className="skeleton h-8 w-full" />
                <div className="skeleton h-8 w-full" />
              </div>
            ) : (audit.data?.length ?? 0) === 0 ? (
              <div className="py-3">
                <MiniEmpty title="Belum ada aktivitas" description="Setiap perubahan administrasi akan tercatat di sini." />
              </div>
            ) : (
              <div className="divide-y">
                {audit.data?.slice(0, 4).map((entry) => (
                  <ListRow
                    key={entry.id}
                    leading={<span className="mt-1.5 size-1.5 rounded-full bg-accent" aria-hidden />}
                    title={auditLabel(entry.action)}
                    meta={relativeTime(entry.created_at)}
                    trailing={<Layers className="size-3.5 text-muted-2" aria-hidden />}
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
