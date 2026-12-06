"use client";

import { CalendarClock, CheckCircle2, ClipboardCheck, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FormRow, Input } from "@/components/ui/field";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineAlert } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import {
  formatDateTime,
  formatScore,
  fromLocalInput,
  statusLabel,
  statusTone,
  toLocalInput,
} from "@/lib/format";
import { useApi } from "@/lib/hooks";
import type {
  ClassExam,
  Participant,
  TeacherAttempt,
  TeacherAttemptDetail,
  Version,
} from "@/lib/types";

interface DetailProps {
  exam: ClassExam;
  title: string;
  onClose: () => void;
  onChanged: () => void;
  canManage: boolean;
}

export function ExamDetail({ exam, title, onClose, onChanged, canManage }: DetailProps) {
  const toast = useToast();
  const participants = useApi<Participant[]>(`class-exams/${exam.id}/participants?limit=100`);
  const attempts = useApi<TeacherAttempt[]>(`class-exams/${exam.id}/attempts?limit=100`);
  const version = useApi<Version>(`module-versions/${exam.module_version_id}`);

  const [startsAt, setStartsAt] = useState(toLocalInput(exam.starts_at));
  const [endsAt, setEndsAt] = useState(toLocalInput(exam.ends_at));
  const [duration, setDuration] = useState(String(exam.duration_minutes));
  const [confirm, setConfirm] = useState<"publish" | "release" | null>(null);
  const [grading, setGrading] = useState<TeacherAttempt | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const participantMap = new Map((participants.data ?? []).map((row) => [row.id, row]));
  const released = Boolean(exam.results_released_at);

  async function saveSchedule(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const starts = fromLocalInput(startsAt);
    const ends = fromLocalInput(endsAt);
    if (!starts || !ends) {
      setError("Tanggal mulai dan selesai wajib diisi.");
      return;
    }
    if (new Date(ends).getTime() <= new Date(starts).getTime()) {
      setError("Waktu selesai harus setelah waktu mulai.");
      return;
    }
    setPending(true);
    try {
      await api(`class-exams/${exam.id}/schedule`, {
        method: "PUT",
        body: {
          expected_revision: exam.revision,
          starts_at: starts,
          ends_at: ends,
          duration_minutes: Number(duration) || exam.duration_minutes,
        },
      });
      toast.success("Jadwal ujian diperbarui");
      onChanged();
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Jadwal gagal disimpan");
    } finally {
      setPending(false);
    }
  }

  async function publishOrRelease() {
    setPending(true);
    try {
      if (confirm === "publish") {
        await api(`class-exams/${exam.id}/publish`, {
          method: "POST",
          body: { expected_revision: exam.revision },
        });
        toast.success("Ujian diterbitkan", "Peserta dikunci dari penempatan saat ini.");
      } else {
        await api(`class-exams/${exam.id}/release-results`, {
          method: "POST",
          body: { expected_revision: exam.revision },
        });
        toast.success("Hasil ujian dirilis", "Siswa dapat membaca nilai mereka.");
      }
      setConfirm(null);
      onChanged();
      onClose();
    } catch (cause) {
      toast.error(
        confirm === "publish" ? "Ujian gagal diterbitkan" : "Hasil gagal dirilis",
        cause instanceof Error ? cause.message : undefined,
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={title}
        description={`${formatDateTime(exam.starts_at)} · ${exam.duration_minutes} menit`}
        size="xl"
        footer={
          <>
            {canManage && exam.state === "draft" ? (
              <Button variant="primary" onClick={() => setConfirm("publish")} loading={pending}>
                Terbitkan ujian
              </Button>
            ) : null}
            {canManage && exam.state === "published" && !released ? (
              <Button variant="primary" onClick={() => setConfirm("release")} loading={pending}>
                Rilis hasil
              </Button>
            ) : null}
            <Button onClick={onClose}>Tutup</Button>
          </>
        }
      >
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(exam.state)} dot>{statusLabel(exam.state)}</Badge>
            {released ? <Badge tone="success" dot>Hasil dirilis {formatDateTime(exam.results_released_at)}</Badge> : null}
            <Badge tone="neutral">{participants.data?.length ?? 0} peserta</Badge>
          </div>

          {exam.state === "draft" && canManage ? (
            <section>
              <h3 className="text-label font-semibold text-heading">Jadwal ujian</h3>
              <form onSubmit={saveSchedule} className="mt-2 space-y-3 rounded-panel border bg-surface-2/40 p-4">
                {error ? <InlineAlert tone="danger">{error}</InlineAlert> : null}
                <FormRow>
                  <Field label="Mulai" htmlFor="exam-start" required>
                    <Input id="exam-start" type="datetime-local" required value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
                  </Field>
                  <Field label="Selesai" htmlFor="exam-end" required>
                    <Input id="exam-end" type="datetime-local" required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
                  </Field>
                </FormRow>
                <div className="flex items-end gap-3">
                  <div className="w-40">
                    <Field label="Durasi (menit)" htmlFor="exam-duration">
                      <Input id="exam-duration" type="number" min={1} max={600} value={duration} onChange={(e) => setDuration(e.target.value)} />
                    </Field>
                  </div>
                  <Button type="submit" variant="secondary" loading={pending}>Simpan jadwal</Button>
                </div>
              </form>
            </section>
          ) : (
            <section className="grid gap-2 rounded-panel border bg-surface-2/40 p-4 sm:grid-cols-2">
              <div className="flex items-center gap-2 text-label">
                <CalendarClock className="size-4 text-muted" aria-hidden />
                {formatDateTime(exam.starts_at)}
              </div>
              <div className="flex items-center gap-2 text-label">
                <CheckCircle2 className="size-4 text-muted" aria-hidden />
                Berakhir {formatDateTime(exam.ends_at)}
              </div>
            </section>
          )}

          <section>
            <h3 className="flex items-center gap-2 text-label font-semibold text-heading">
              <Users className="size-4 text-muted" aria-hidden />
              Peserta
            </h3>
            {participants.error ? (
              <ErrorState message={participants.error} onRetry={participants.refetch} compact />
            ) : participants.loading && !participants.data ? (
              <div className="skeleton mt-2 h-16 w-full" />
            ) : (participants.data?.length ?? 0) === 0 ? (
              <div className="mt-2">
                <EmptyState
                  title="Belum ada peserta"
                  description="Terbitkan ujian setelah siswa ditempatkan di kelas ini. Peserta diambil dari penempatan aktif saat publikasi."
                  compact
                />
              </div>
            ) : (
              <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {participants.data?.slice(0, 12).map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-2 rounded-control border px-3 py-2">
                    <span className="truncate text-label">{row.full_name}</span>
                    <span className="num shrink-0 text-meta text-muted">{row.student_number ?? "—"}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h3 className="flex items-center gap-2 text-label font-semibold text-heading">
              <ClipboardCheck className="size-4 text-muted" aria-hidden />
              Pengerjaan
            </h3>
            {attempts.error ? (
              <ErrorState message={attempts.error} onRetry={attempts.refetch} compact />
            ) : attempts.loading && !attempts.data ? (
              <div className="skeleton mt-2 h-20 w-full" />
            ) : (attempts.data?.length ?? 0) === 0 ? (
              <p className="mt-2 text-label text-muted">Belum ada siswa yang mulai mengerjakan.</p>
            ) : (
              <div className="mt-2 overflow-x-auto rounded-panel border">
                <table className="w-full text-left">
                  <thead className="bg-surface-2/60 text-meta uppercase tracking-[0.06em] text-muted">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Siswa</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold">Nilai</th>
                      <th className="px-3 py-2 font-semibold">Esai</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {attempts.data?.map((attempt) => {
                      const participant = participantMap.get(attempt.participant_id);
                      const finalized = attempt.status === "submitted" || attempt.status === "graded";
                      return (
                        <tr key={attempt.id} className="border-t">
                          <td className="px-3 py-2 text-label">{participant?.full_name ?? "Peserta"}</td>
                          <td className="px-3 py-2"><Badge tone={statusTone(attempt.status)}>{statusLabel(attempt.status)}</Badge></td>
                          <td className="num px-3 py-2 text-label">{formatScore(attempt.score)}<span className="text-muted">/{attempt.total_points}</span></td>
                          <td className="num px-3 py-2 text-label text-muted">{attempt.pending_essays}</td>
                          <td className="px-3 py-2 text-right">
                            {finalized ? (
                              <Button size="sm" variant="secondary" onClick={() => setGrading(attempt)}>
                                {attempt.pending_essays > 0 ? "Nilai" : "Lihat"}
                              </Button>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirm === "publish"}
        onClose={() => setConfirm(null)}
        onConfirm={() => void publishOrRelease()}
        title="Terbitkan ujian?"
        description="Peserta diambil dari penempatan kelas yang aktif saat ini. Setelah terbit, siswa dapat mulai pada jadwal yang ditentukan."
        confirmLabel="Terbitkan"
        pending={pending}
      />
      <ConfirmDialog
        open={confirm === "release"}
        onClose={() => setConfirm(null)}
        onConfirm={() => void publishOrRelease()}
        title="Rilis hasil ujian?"
        description="Nilai dapat dibaca siswa setelah dirilis. Pastikan seluruh esai sudah dinilai; rilis tidak dapat ditarik kembali."
        confirmLabel="Rilis hasil"
        pending={pending}
      />

      {grading ? (
        <GradingModal
          attemptId={grading.id}
          version={version.data ?? null}
          onClose={() => setGrading(null)}
          onSaved={() => {
            attempts.refetch();
            onChanged();
          }}
        />
      ) : null}
    </>
  );
}

function GradingModal({
  attemptId,
  version,
  onClose,
  onSaved,
}: {
  attemptId: string;
  version: Version | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const attempt = useApi<TeacherAttemptDetail>(`exam-attempts/${attemptId}`);
  const items = version?.snapshot?.items ?? [];
  const [grades, setGrades] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const raw = attempt.data?.grading ?? {};
    const next: Record<string, string> = {};
    for (const item of items) {
      const value = (raw as Record<string, unknown>)[item.question_id];
      if (typeof value === "number") next[item.question_id] = String(value);
    }
    setGrades(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt.data?.id, attempt.data?.revision]);

  if (attempt.loading && !attempt.data) return <Modal open onClose={onClose} title="Menilai esai"><PageSkeleton rows={2} /></Modal>;
  if (attempt.error) return <Modal open onClose={onClose} title="Menilai esai"><ErrorState message={attempt.error} onRetry={attempt.refetch} /></Modal>;

  const data = attempt.data;
  const essays = items.filter((item) => item.content?.kind === "essay");

  async function save() {
    if (!data) return;
    setError(null);
    const list = essays
      .filter((item) => grades[item.question_id] !== undefined && grades[item.question_id] !== "")
      .map((item) => ({ question_id: item.question_id, points: Number(grades[item.question_id]) }));
    if (list.length === 0) {
      setError("Isi nilai minimal satu esai.");
      return;
    }
    if (list.some((grade) => Number.isNaN(grade.points) || grade.points < 0)) {
      setError("Nilai harus berupa angka 0 atau lebih.");
      return;
    }
    setPending(true);
    try {
      await api(`exam-attempts/${attemptId}/essay-grades`, {
        method: "PUT",
        body: { expected_revision: data.revision, grades: list },
      });
      toast.success("Nilai esai disimpan");
      attempt.refetch();
      onSaved();
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Nilai gagal disimpan");
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Menilai esai"
      description={data ? `${formatScore(data.score)} / ${data.total_points} · ${data.pending_essays} esai menunggu` : "Memuat jawaban"}
      size="lg"
      footer={
        <>
          <Button onClick={onClose} disabled={pending}>Tutup</Button>
          <Button variant="primary" onClick={() => void save()} loading={pending} disabled={essays.length === 0}>
            Simpan nilai
          </Button>
        </>
      }
    >
      {error ? <div className="mb-3"><InlineAlert tone="danger">{error}</InlineAlert></div> : null}
      {essays.length === 0 ? (
        <EmptyState title="Tidak ada esai" description="Ujian ini hanya berisi pilihan ganda sehingga nilai dihitung otomatis." compact />
      ) : (
        <div className="space-y-4">
          {essays.map((item, index) => {
            const answer = data?.answers?.[item.question_id] ?? "";
            return (
              <div key={item.question_id} className="rounded-panel border p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-label font-semibold text-heading">Esai {index + 1}</p>
                  <Badge tone="neutral">Maks {item.points}</Badge>
                </div>
                <p className="mt-2 text-label text-text">{item.content?.prompt}</p>
                <div className="mt-3 rounded-control bg-surface-2/70 p-3 text-label text-muted">
                  {answer || <span className="italic">Tidak dijawab</span>}
                </div>
                <div className="mt-3 w-32">
                  <Field label="Nilai" htmlFor={`grade-${item.question_id}`}>
                    <Input
                      id={`grade-${item.question_id}`}
                      type="number"
                      min={0}
                      max={item.points}
                      value={grades[item.question_id] ?? ""}
                      onChange={(e) => setGrades((current) => ({ ...current, [item.question_id]: e.target.value }))}
                      disabled={!answer}
                    />
                  </Field>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
