"use client";

import { BarChart3, FileText, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "@/components/shell/session-provider";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Field, FormRow, Input } from "@/components/ui/field";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineAlert } from "@/components/ui/states";
import { DataTable, type Column } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { api, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { formatDateTime } from "@/lib/format";
import type { ReportJob, SubjectStatistics } from "@/lib/types";

const JOB_LABEL: Record<string, string> = {
  pending: "Menunggu worker",
  started: "Diproses",
  success: "Selesai",
  failed: "Gagal",
};

function jobTone(status: string): "success" | "danger" | "info" | "neutral" {
  if (status === "success") return "success";
  if (status === "failed") return "danger";
  if (status === "pending" || status === "started") return "info";
  return "neutral";
}

export default function LaporanPage() {
  const { session } = useSession();
  const statistics = useApi<SubjectStatistics>("subjects/statistics");
  const [jobId, setJobId] = useState<string | null>(null);
  const jobDetail = useApi<ReportJob>(jobId ? `jobs/${jobId}` : null);
  const [history, setHistory] = useState<ReportJob[]>([]);
  const [requesting, setRequesting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Worker sandbox sering tidak berjalan, jadi job bisa pending lama: polling berhenti sendiri.
  useEffect(() => {
    if (!jobId) return;
    if (jobDetail.data) {
      setHistory((rows) => {
        const others = rows.filter((row) => row.id !== jobDetail.data!.id);
        return [jobDetail.data!, ...others].slice(0, 10);
      });
      if (["success", "failed"].includes(jobDetail.data.status)) {
        setJobId(null);
        return;
      }
    }
    pollRef.current = setInterval(() => jobDetail.refetch(), 5000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId, jobDetail.data?.status, jobDetail.data?.result]);

  const requestReport = useCallback(async () => {
    setActionError(null);
    setRequesting(true);
    try {
      const job = await api<ReportJob>("jobs/subject-report", {
        method: "POST",
        headers: { "Idempotency-Key": `laporan-${Date.now()}` },
      });
      setHistory((rows) => [job, ...rows.filter((row) => row.id !== job.id)].slice(0, 10));
      setJobId(job.id);
    } catch (cause) {
      setActionError(errorMessage(cause));
    } finally {
      setRequesting(false);
    }
  }, []);

  if (!session) return <PageSkeleton />;
  if (session.school.role === "student") {
    return (
      <PageHeader eyebrow="Laporan" title="Khusus staf pengajar" description="Laporan statistik hanya untuk guru dan admin sekolah." />
    );
  }

  const statRows: { label: string; value: string }[] = [
    {
      label: "Mata pelajaran terdaftar",
      value: statistics.loading
        ? "…"
        : statistics.error
          ? "—"
          : String(statistics.data?.subject_count ?? 0),
    },
  ];

  const columns: Column<ReportJob>[] = [
    {
      key: "job",
      header: "Job laporan",
      primary: true,
      render: (row) => (
        <div>
          <p className="num font-semibold">{row.id.slice(0, 8)}…</p>
          <p className="text-meta text-muted">Diajukan {formatDateTime(row.created_at)}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <Badge tone={jobTone(row.status)}>{JOB_LABEL[row.status] ?? row.status}</Badge>,
    },
    {
      key: "completed",
      header: "Selesai",
      render: (row) => (row.completed_at ? formatDateTime(row.completed_at) : "—"),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Laporan · ${session.school.name}`}
        title="Statistik dan laporan"
        description="Ringkasan data akademik dan pekerjaan latar belakang (job) yang dijalankan server, misalnya rekap mata pelajaran."
      />

      {actionError ? <InlineAlert tone="danger" title="Permintaan laporan gagal">{actionError}</InlineAlert> : null}

      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-h3 font-semibold flex items-center gap-2">
              <BarChart3 className="size-4 text-brand" aria-hidden /> Statistik cepat
            </h2>
            <p className="mt-1 text-label text-muted">Diambil langsung dari endpoint statistik backend.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" icon={<RefreshCw className="size-4" aria-hidden />} onClick={() => statistics.refetch()}>
              Segarkan
            </Button>
            <Button
              variant="primary"
              icon={<FileText className="size-4" aria-hidden />}
              loading={requesting}
              onClick={() => void requestReport()}
            >
              Buat laporan mapel
            </Button>
          </div>
        </div>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {statRows.map((row) => (
            <div key={row.label} className="rounded-panel border bg-surface px-4 py-3">
              <dt className="text-meta text-muted">{row.label}</dt>
              <dd className="num text-h2 font-bold text-heading">{row.value}</dd>
            </div>
          ))}
        </dl>
        {statistics.error ? <ErrorState message={statistics.error} onRetry={statistics.refetch} compact /> : null}
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="text-h3 font-semibold">Riwayat job laporan</h2>
            <p className="mt-1 text-label text-muted">
              Status diambil ulang setiap 5 detik selama ada job yang belum selesai.
            </p>
          </div>
          <Button variant="secondary" icon={<RefreshCw className="size-4" aria-hidden />} onClick={() => jobId ? jobDetail.refetch() : undefined} disabled={!jobId}>
            Segarkan status
          </Button>
        </div>
        <div className="p-5">
          {jobDetail.data && !["success", "failed"].includes(jobDetail.data.status) ? (
            <InlineAlert tone="info" title={`Job ${jobDetail.data.id.slice(0, 8)}… ${JOB_LABEL[jobDetail.data.status] ?? jobDetail.data.status}`}>
              Server belum menyelesaikan job ini. Pada penyiapan demo tanpa worker, job bisa tetap menunggu lama.
            </InlineAlert>
          ) : null}
          {jobDetail.error ? (
            <ErrorState message={jobDetail.error} onRetry={jobDetail.refetch} compact />
          ) : (
            <DataTable
              columns={columns}
              rows={history}
              rowKey={(row) => row.id}
              loading={jobDetail.loading && history.length === 0}
              empty={
                <EmptyState
                  icon={FileText}
                  title="Belum ada job"
                  description="Klik “Buat laporan mapel” untuk mengajukan laporan pertama."
                  compact
                />
              }
            />
          )}
        </div>
      </section>

      <FormRow>
        <Field label="Telusuri job berdasarkan ID" htmlFor="job-id" hint="Tempel ID job untuk melihat status terkininya.">
          <Input id="job-id" value={jobId ?? ""} onChange={(e) => setJobId(e.target.value.trim() || null)} placeholder="uuid job…" />
        </Field>
      </FormRow>
    </div>
  );
}
