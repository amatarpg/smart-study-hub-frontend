"use client";

import { ArrowRight, ClipboardList, Timer } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/components/shell/session-provider";
import { ExamsTab } from "@/components/exams/exams-tab";
import { ModulesTab } from "@/components/exams/modules-tab";
import { QuestionsTab } from "@/components/exams/questions-tab";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { PageHeader, TabNav } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineAlert } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, errorMessage } from "@/lib/api";
import { countdown, formatDateTime, periodLabel } from "@/lib/format";
import { useApi } from "@/lib/hooks";
import type {
  Assignment,
  ClassRoom,
  Group,
  Period,
  StudentExam,
  Subject,
  Teacher,
} from "@/lib/types";

const TABS = [
  { key: "ujian", label: "Ujian kelas" },
  { key: "modul", label: "Modul" },
  { key: "soal", label: "Bank soal" },
];

export default function UjianPage() {
  const { session } = useSession();
  const params = useSearchParams();
  const tab = params.get("tab") ?? "ujian";
  if (!session) return <PageSkeleton />;
  if (session.school.role === "student") return <StudentExams />;
  return <EducatorExams tab={tab} />;
}

function EducatorExams({ tab }: { tab: string }) {
  const { session } = useSession();
  const periods = useApi<Period[]>("academic-periods?limit=100");
  const [periodId, setPeriodId] = useState("");

  if (!session) return <PageSkeleton />;
  if (periods.loading && !periods.data) return <PageSkeleton rows={4} />;
  if (periods.error) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Ujian" title="Ujian & soal" description="Jadwal ujian, modul, dan bank soal sekolah." />
        <ErrorState message={periods.error} onRetry={periods.refetch} />
      </div>
    );
  }

  const openPeriod = periods.data?.find((row) => row.status === "open");
  const effectivePeriod = periodId || openPeriod?.id || periods.data?.[0]?.id || "";

  if (!effectivePeriod) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow={`Ujian · ${session.school.name}`} title="Ujian & soal" description="Semua pekerjaan ujian berjalan di dalam semester." />
        <EmptyState
          icon={ClipboardList}
          title="Belum ada semester"
          description="Admin sekolah perlu membuat dan membuka semester sebelum ujian bisa disusun."
          action={
            session.school.role === "admin" ? (
              <Link href="/katalog?tab=semester" className={buttonClass("primary", "sm")}>Atur semester</Link>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Ujian & soal · ${session.school.name}`}
        title="Ruang ujian sekolah"
        description="Tulis soal, susun modul, jadwalkan ujian kelas, nilai esai, lalu rilis hasil. Semua perubahan tercatat di jejak audit."
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabNav items={TABS.map((item) => ({ ...item, href: `/ujian?tab=${item.key}` }))} active={tab} />
        <div className="w-full max-w-xs">
          <Select aria-label="Pilih semester" value={effectivePeriod} onChange={(e) => setPeriodId(e.target.value)}>
            {(periods.data ?? []).map((period) => (
              <option key={period.id} value={period.id}>
                {periodLabel(period)} · {period.status === "open" ? "dibuka" : "ditutup"}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <EducatorContent periodId={effectivePeriod} tab={tab} />
    </div>
  );
}

function EducatorContent({ periodId, tab }: { periodId: string; tab: string }) {
  const { session } = useSession();
  const isAdmin = session?.school.role === "admin";
  const classes = useApi<ClassRoom[]>("classes?limit=100");
  const subjects = useApi<Subject[]>("subjects?limit=100");
  const teachers = useApi<Teacher[]>(isAdmin ? "teachers?limit=100" : null);
  const groups = useApi<Group[]>(`coordination-groups?period_id=${periodId}&limit=100`);
  const assignments = useApi<Assignment[]>(`teaching-assignments?period_id=${periodId}&limit=100`);

  if (!session) return <PageSkeleton />;
  if (groups.loading && !groups.data) return <PageSkeleton rows={4} />;
  const groupError = groups.error;

  if (groupError) {
    return <ErrorState message={groupError} onRetry={groups.refetch} />;
  }

  const classRows = classes.data ?? [];
  const subjectRows = subjects.data ?? [];
  const teacherRows = teachers.data ?? [];
  const groupRows = groups.data ?? [];
  const assignmentRows = (assignments.data ?? []).filter((row) => row.is_active);

  if (tab === "modul") {
    return (
      <ModulesTab
        periodId={periodId}
        groups={groupRows}
        subjects={subjectRows}
        teachers={teacherRows}
        gradeLevels={session.capabilities.grade_levels}
        isAdmin={isAdmin}
        currentUserId={session.user.id}
        onGroupsChanged={groups.refetch}
      />
    );
  }
  if (tab === "soal") {
    return (
      <QuestionsTab
        groups={groupRows}
        subjects={subjectRows}
        currentUserId={session.user.id}
        isAdmin={isAdmin}
      />
    );
  }

  return (
    <ExamsTab
      periodId={periodId}
      classes={classRows}
      subjects={subjectRows}
      groups={groupRows}
      assignments={assignmentRows}
    />
  );
}

function StudentExams() {
  const { session } = useSession();
  const toast = useToast();
  const query = useApi<StudentExam[]>("student/exams?limit=100");
  const [now, setNow] = useState(() => Date.now());
  const [starting, setStarting] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "open" | "upcoming" | "done">("all");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const exams = useMemo(() => {
    const rows = [...(query.data ?? [])].sort(
      (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
    );
    if (filter === "all") return rows;
    return rows.filter((exam) => {
      const start = new Date(exam.starts_at).getTime();
      const end = new Date(exam.ends_at).getTime();
      if (filter === "open") return now >= start && now < end;
      if (filter === "upcoming") return now < start;
      return now >= end;
    });
  }, [query.data, filter, now]);

  async function openAttempt(exam: StudentExam) {
    setStarting(exam.id);
    try {
      const attempt = await api<{ id: string }>(`student/exams/${exam.id}/attempt`, { method: "POST" });
      window.location.assign(`/ujian/kerjakan?attempt=${attempt.id}&title=${encodeURIComponent(exam.title)}`);
    } catch (cause) {
      toast.error("Ujian tidak dapat dibuka", errorMessage(cause));
    } finally {
      setStarting(null);
    }
  }

  if (!session) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Ujian saya · ${session.school.name}`}
        title="Jadwal dan hasil ujian"
        description="Ujian hanya bisa dibuka pada rentang waktunya. Jawaban tersimpan otomatis selama Anda mengerjakan."
      />

      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "all", label: "Semua" },
          { key: "open", label: "Berlangsung" },
          { key: "upcoming", label: "Terjadwal" },
          { key: "done", label: "Selesai" },
        ].map((item) => (
          <Button
            key={item.key}
            size="sm"
            variant={filter === item.key ? "primary" : "secondary"}
            onClick={() => setFilter(item.key as typeof filter)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {query.error ? (
        <ErrorState message={query.error} onRetry={query.refetch} />
      ) : query.loading && !query.data ? (
        <PageSkeleton rows={3} />
      ) : exams.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={filter === "all" ? "Belum ada ujian" : "Tidak ada ujian pada filter ini"}
          description="Ujian muncul setelah guru menerbitkannya dan Anda terdaftar sebagai peserta di kelas."
        />
      ) : (
        <ul className="grid gap-3">
          {exams.map((exam) => {
            const start = new Date(exam.starts_at).getTime();
            const end = new Date(exam.ends_at).getTime();
            const open = now >= start && now < end;
            const done = now >= end;
            const released = Boolean(exam.results_released_at);
            const canOpen = open || (done && released);
            return (
              <li key={exam.id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-h3 font-semibold">{exam.title}</h2>
                    <Badge tone={open ? "success" : done ? (released ? "info" : "neutral") : "info"} dot>
                      {open ? "Berlangsung" : done ? (released ? "Hasil dirilis" : "Menunggu hasil") : "Terjadwal"}
                    </Badge>
                  </div>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted">
                    <span>{formatDateTime(exam.starts_at)}</span>
                    <span className="inline-flex items-center gap-1"><Timer className="size-3.5" aria-hidden />{exam.duration_minutes} menit</span>
                    {open ? <span className="font-semibold text-accent">Sisa {countdown(exam.ends_at)}</span> : null}
                  </p>
                </div>
                {canOpen ? (
                  <Button
                    variant={open ? "primary" : "secondary"}
                    loading={starting === exam.id}
                    onClick={() => void openAttempt(exam)}
                  >
                    {open ? "Kerjakan ujian" : "Lihat hasil"}
                    <ArrowRight className="size-4" aria-hidden />
                  </Button>
                ) : (
                  <span className="text-label text-muted">
                    {done ? "Ujian selesai" : `Dibuka ${formatDateTime(exam.starts_at)}`}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <InlineAlert tone="info" title="Peserta diambil saat ujian diterbitkan">
        Bila ujian yang seharusnya Anda ikuti tidak muncul, hubungi guru atau admin sekolah untuk memeriksa
        penempatan kelas dan daftar peserta.
      </InlineAlert>
    </div>
  );
}
