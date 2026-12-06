"use client";

import { ArrowRight, CalendarClock, ClipboardList, GraduationCap, Timer } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DashboardHero, ListRow, MiniEmpty } from "@/components/dashboard/shared";
import { useSession } from "@/components/shell/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { Stat } from "@/components/ui/progress";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, errorMessage } from "@/lib/api";
import { countdown, formatDateTime, formatLongDate, firstName, formatDate } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import type { Attempt, ClassRoom, Enrollment, StudentExam, StudentProfile } from "@/lib/types";

type ExamPhase = "upcoming" | "open" | "ended";

function phaseOf(exam: StudentExam, now: number): ExamPhase {
  const start = new Date(exam.starts_at).getTime();
  const end = new Date(exam.ends_at).getTime();
  if (now < start) return "upcoming";
  if (now < end) return "open";
  return "ended";
}

const PHASE_COPY: Record<ExamPhase, { label: string; tone: "info" | "success" | "neutral" }> = {
  upcoming: { label: "Terjadwal", tone: "info" },
  open: { label: "Berlangsung", tone: "success" },
  ended: { label: "Selesai", tone: "neutral" },
};

export function StudentDashboard() {
  const { session } = useSession();
  const toast = useToast();
  const [today, setToday] = useState("Ruang kerja hari ini");
  const [now, setNow] = useState(() => Date.now());
  const [starting, setStarting] = useState<string | null>(null);

  useEffect(() => {
    setToday(formatLongDate());
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const profile = useApi<StudentProfile>("student/profile");
  const enrollments = useApi<Enrollment[]>("student/enrollments?limit=50");
  const exams = useApi<StudentExam[]>("student/exams");
  const classes = useApi<ClassRoom[]>("classes?limit=100");

  const classMap = useMemo(
    () => new Map((classes.data ?? []).map((row) => [row.id, row])),
    [classes.data],
  );
  const activeEnrollment = (enrollments.data ?? []).find((row) => row.state === "active");
  const examRows = useMemo(
    () =>
      [...(exams.data ?? [])].sort(
        (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
      ),
    [exams.data],
  );
  const openExam = examRows.find((exam) => phaseOf(exam, now) === "open");
  const nextExam =
    openExam ??
    examRows.find((exam) => phaseOf(exam, now) === "upcoming") ??
    null;
  const released = examRows.filter(
    (exam) => exam.results_released_at && phaseOf(exam, now) === "ended",
  );

  async function openAttempt(exam: StudentExam) {
    setStarting(exam.id);
    try {
      const attempt = await api<Attempt>(`student/exams/${exam.id}/attempt`, { method: "POST" });
      window.location.assign(`/ujian/kerjakan?attempt=${attempt.id}`);
    } catch (cause) {
      toast.error("Ujian tidak dapat dibuka", errorMessage(cause));
    } finally {
      setStarting(null);
    }
  }

  if (!session) return <PageSkeleton />;
  if (exams.loading && !exams.data) return <PageSkeleton rows={4} />;
  if (exams.error) return <ErrorState message={exams.error} onRetry={exams.refetch} />;

  const heroDescription = openExam
    ? `${openExam.title} sedang berlangsung. Sisa waktu ${countdown(openExam.ends_at)} — kerjakan sekarang.`
    : nextExam
      ? `${nextExam.title} dimulai ${formatDateTime(nextExam.starts_at)}. Siapkan diri sebelum waktu dibuka.`
      : "Belum ada ujian terjadwal untuk kelas Anda. Nilai akan tampil setelah guru merilis hasil.";

  return (
    <div className="space-y-6">
      <DashboardHero
        eyebrow={`${today} · ${session.school.name}`}
        title={`${firstName(session.user.full_name)}, ini ruang ujian Anda.`}
        description={heroDescription}
        actions={
          openExam ? (
            <Button
              variant="primary"
              loading={starting === openExam.id}
              onClick={() => void openAttempt(openExam)}
            >
              Kerjakan sekarang
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          ) : (
            <Link href="/ujian" className={buttonClass("primary")}>
              Semua ujian saya
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          )
        }
        aside={
          <div className="w-full max-w-xs rounded-panel border bg-surface/90 p-4 shadow-soft">
            <div className="flex items-center justify-between gap-2">
              <p className="text-meta font-semibold uppercase tracking-[0.1em] text-muted">
                {openExam ? "Sedang berlangsung" : "Ujian berikutnya"}
              </p>
              <CalendarClock className="size-4 text-muted" aria-hidden />
            </div>
            {nextExam ? (
              <>
                <p className="mt-2 text-label font-semibold text-heading">{nextExam.title}</p>
                <p className="mt-1 text-meta text-muted">
                  {openExam
                    ? `Berakhir ${formatDateTime(openExam.ends_at)}`
                    : `${formatDateTime(nextExam.starts_at)} · ${nextExam.duration_minutes} menit`}
                </p>
                {openExam ? (
                  <p className="num mt-2 text-label font-semibold text-accent">
                    {countdown(openExam.ends_at)} lagi
                  </p>
                ) : null}
              </>
            ) : (
              <p className="mt-2 text-meta text-muted">Tidak ada ujian dalam waktu dekat.</p>
            )}
          </div>
        }
      />

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Ujian saya" value={examRows.length} hint="Semester ini" icon={ClipboardList} />
        <Stat label="Berlangsung" value={openExam ? 1 : 0} hint="Bisa dikerjakan sekarang" icon={Timer} />
        <Stat label="Hasil dirilis" value={released.length} hint="Nilai bisa dilihat" icon={GraduationCap} />
        <Stat
          label="Kelas"
          value={activeEnrollment ? classMap.get(activeEnrollment.class_id)?.name ?? "—" : "—"}
          hint={activeEnrollment ? "Penempatan aktif" : "Belum ditempatkan"}
          icon={GraduationCap}
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
            <div>
              <h2 className="text-h3 font-semibold">Daftar ujian</h2>
              <p className="mt-1 text-label text-muted">Ujian yang diikuti kelas Anda semester ini.</p>
            </div>
            <Link
              href="/ujian"
              className="block w-full pt-1 text-meta font-semibold text-accent hover:underline sm:w-auto sm:pt-0"
            >
              Buka halaman ujian
            </Link>
          </div>
          <div className="px-5 py-2">
            {examRows.length === 0 ? (
              <div className="py-3">
                <MiniEmpty
                  title="Belum ada ujian"
                  description="Ujian muncul di sini setelah guru menerbitkannya dan Anda terdaftar sebagai peserta."
                />
              </div>
            ) : (
              <div className="divide-y">
                {examRows.map((exam) => {
                  const phase = phaseOf(exam, now);
                  const copy = PHASE_COPY[phase];
                  const canOpen = phase === "open" || (phase === "ended" && Boolean(exam.results_released_at));
                  return (
                    <ListRow
                      key={exam.id}
                      title={exam.title}
                      meta={`${formatDate(exam.starts_at)} · ${exam.duration_minutes} menit${
                        exam.results_released_at ? " · hasil dirilis" : ""
                      }`}
                      trailing={
                        canOpen ? (
                          <Button
                            size="sm"
                            variant={phase === "open" ? "primary" : "secondary"}
                            loading={starting === exam.id}
                            onClick={() => void openAttempt(exam)}
                          >
                            {phase === "open" ? "Kerjakan" : "Lihat hasil"}
                          </Button>
                        ) : (
                          <Badge tone={copy.tone}>{copy.label}</Badge>
                        )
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
            <h2 className="text-h3 font-semibold">Data siswa</h2>
            <p className="mt-1 text-label text-muted">Identitas dan penempatan kelas</p>
          </div>
          <div className="px-5 py-4">
            {profile.error ? (
              <MiniEmpty
                title="Profil belum terhubung"
                description="Akun ini belum punya profil siswa. Hubungi admin sekolah untuk melengkapinya."
              />
            ) : (
              <dl className="space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-label text-muted">Nama</dt>
                  <dd className="text-right text-label font-semibold text-heading">
                    {profile.data?.member?.full_name ?? session.user.full_name}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-label text-muted">Nomor induk</dt>
                  <dd className="num text-label font-semibold text-heading">
                    {profile.data?.student_number ?? "—"}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-label text-muted">NISN</dt>
                  <dd className="num text-label font-semibold text-heading">
                    {profile.data?.nisn ?? "—"}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-label text-muted">Kelas aktif</dt>
                  <dd className="text-right text-label font-semibold text-heading">
                    {activeEnrollment
                      ? classMap.get(activeEnrollment.class_id)?.name ?? "Kelas"
                      : "Belum ditempatkan"}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-label text-muted">Status</dt>
                  <dd className="text-right">
                    <Badge tone={profile.data?.status === "active" ? "success" : "neutral"}>
                      {profile.data?.status === "active" ? "Aktif" : "Belum aktif"}
                    </Badge>
                  </dd>
                </div>
              </dl>
            )}
            {enrollments.data && enrollments.data.length > 1 ? (
              <p className="mt-4 border-t pt-3 text-meta text-muted">
                Riwayat penempatan: {enrollments.data.length} semester tercatat.
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
