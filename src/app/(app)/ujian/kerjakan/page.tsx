"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock3,
  CloudOff,
  Loader2,
  Send,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Field, Textarea } from "@/components/ui/field";
import { ConfirmDialog } from "@/components/ui/modal";
import { Meter } from "@/components/ui/progress";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineAlert } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { formatScore, statusLabel } from "@/lib/format";
import type { StudentAttempt } from "@/lib/types";

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

const BATCH = 20;

export default function KerjakanPage() {
  return (
    <Suspense fallback={<PlayerFrame><PageSkeleton rows={6} /></PlayerFrame>}>
      <AttemptPlayer />
    </Suspense>
  );
}

function AttemptPlayer() {
  const params = useSearchParams();
  const attemptId = params.get("attempt");
  const fallbackTitle = params.get("title");
  const toast = useToast();

  const query = useApi<StudentAttempt>(attemptId ? `student/attempts/${attemptId}` : null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [revision, setRevision] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [autoSubmitted, setAutoSubmitted] = useState(false);

  const savedRef = useRef<Record<string, string>>({});
  const revisionRef = useRef<number | null>(null);
  const pendingRef = useRef<Record<string, string>>({});
  const savingRef = useRef(false);
  const deadlineRef = useRef<number | null>(null);
  const submittedRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const data = query.data;
  const readOnly = Boolean(data && data.status !== "in_progress");
  const title = fallbackTitle || "Ujian";

  useEffect(() => {
    if (!data) return;
    savedRef.current = { ...data.answers };
    revisionRef.current = data.revision;
    setAnswers({ ...data.answers });
    setRevision(data.revision);
    setSaveState("saved");
    const offset = new Date(data.server_time).getTime() - Date.now();
    deadlineRef.current = new Date(data.deadline_at).getTime() - offset;
    submittedRef.current = data.status !== "in_progress";
  }, [data]);

  const save = useCallback(async () => {
    if (savingRef.current || submittedRef.current) return;
    const ids = Object.keys(pendingRef.current).slice(0, BATCH);
    if (!ids.length) return;
    const batch = ids.map((id) => ({ question_id: id, value: pendingRef.current[id] || null }));
    savingRef.current = true;
    setSaveState("saving");
    try {
      for (let index = 0; index < batch.length; index += BATCH) {
        const chunk = batch.slice(index, index + BATCH);
        const state = await api<{ revision: number }>(
          `student/attempts/${attemptId}/answers`,
          { method: "PUT", body: { expected_revision: revisionRef.current, answers: chunk } },
        );
        revisionRef.current = state.revision;
        setRevision(state.revision);
        for (const item of chunk) savedRef.current[item.question_id] = item.value ?? "";
        for (const item of chunk) delete pendingRef.current[item.question_id];
      }
      setSaveError(null);
      setSaveState(Object.keys(pendingRef.current).length ? "dirty" : "saved");
    } catch (cause) {
      setSaveError(errorMessage(cause));
      setSaveState("error");
      if (cause instanceof ApiError && cause.status === 409) {
        toast.error("Ujian sudah dikunci", cause.message);
        submittedRef.current = true;
        window.setTimeout(() => query.refetch(), 600);
      }
    } finally {
      savingRef.current = false;
    }
  }, [attemptId, query, toast]);

  useEffect(() => {
    if (readOnly || !data) return;
    const pending = Object.keys(answers).some(
      (id) => (answers[id] ?? "") !== (savedRef.current[id] ?? ""),
    );
    if (!pending) return;
    setSaveState("dirty");
    const timer = window.setTimeout(() => {
      for (const [id, value] of Object.entries(answers)) {
        if ((value ?? "") !== (savedRef.current[id] ?? "")) pendingRef.current[id] = value;
      }
      void save();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [answers, data, readOnly, save]);

  const dirty = useMemo(
    () => Object.keys(answers).some((id) => (answers[id] ?? "") !== (savedRef.current[id] ?? "")),
    [answers],
  );

  useEffect(() => {
    if (!dirty && !saveError) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, saveError]);

  const submit = useCallback(
    async (automatic = false) => {
      if (!attemptId || submitting) return;
      setSubmitting(true);
      try {
        if (Object.keys(pendingRef.current).length) await save();
        const state = await api<{ status: string }>(`student/attempts/${attemptId}/submit`, {
          method: "POST",
          body: { expected_revision: revisionRef.current },
        });
        submittedRef.current = true;
        if (automatic) setAutoSubmitted(true);
        toast.success(
          automatic ? "Waktu habis, jawaban dikirim" : "Ujian terkirim",
          state.status === "graded" ? "Nilai sudah keluar." : "Menunggu penilaian guru.",
        );
        query.refetch();
      } catch (cause) {
        toast.error("Gagal mengirim ujian", errorMessage(cause));
      } finally {
        setSubmitting(false);
        setConfirmOpen(false);
      }
    },
    [attemptId, query, save, submitting, toast],
  );

  useEffect(() => {
    if (readOnly) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      return;
    }
    const tick = () => {
      if (!deadlineRef.current) return;
      const left = Math.max(0, deadlineRef.current - Date.now());
      setRemaining(left);
      if (left === 0 && !submittedRef.current && !submitting) {
        submittedRef.current = true;
        void submit(true);
      }
    };
    tick();
    timerRef.current = window.setInterval(tick, 1000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [readOnly, submit, submitting]);

  if (!attemptId) {
    return (
      <PlayerFrame>
        <EmptyState
          icon={AlertTriangle}
          title="Ujian tidak ditemukan"
          description="Tautan ini tidak memuat ID pengerjaan. Buka ujian dari halaman Ujian saya."
          action={
            <Link href="/ujian" className={buttonClass("primary")}>
              Ke daftar ujian
            </Link>
          }
        />
      </PlayerFrame>
    );
  }

  if (query.loading && !data) {
    return (
      <PlayerFrame>
        <PageSkeleton rows={7} />
      </PlayerFrame>
    );
  }

  if (query.error && !data) {
    return (
      <PlayerFrame>
        <ErrorState message={query.error} onRetry={query.refetch} />
      </PlayerFrame>
    );
  }

  if (!data) return null;

  const questions = data.questions;
  const answeredCount = questions.filter((q) => Boolean((answers[q.id] ?? "").trim())).length;
  const current = questions[active];
  const totalPoints = questions.reduce((sum, q) => sum + q.points, 0);
  const lowTime = remaining !== null && remaining <= 5 * 60 * 1000;

  if (!questions.length) {
    return (
      <PlayerFrame>
        <EmptyState
          icon={Circle}
          title="Belum ada soal pada ujian ini"
          description="Modul ujian belum memiliki soal. Hubungi guru pengampu untuk informasi lebih lanjut."
          action={
            <Link href="/ujian" className={buttonClass("secondary")}>
              Kembali ke daftar ujian
            </Link>
          }
        />
      </PlayerFrame>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/ujian"
          className="inline-flex items-center gap-1.5 text-label font-medium text-muted transition-colors hover:text-text"
        >
          <ArrowLeft className="size-4" aria-hidden /> Daftar ujian
        </Link>
        <div className="flex items-center gap-2">
          {readOnly ? (
            <Badge tone={data.status === "graded" ? "success" : "warning"}>
              {statusLabel(data.status)}
            </Badge>
          ) : (
            <SaveIndicator state={saveState} />
          )}
        </div>
      </div>

      <header className="mt-4">
        <p className="eyebrow">Pengerjaan ujian</p>
        <h1 className="mt-1.5 font-display text-h2 font-bold tracking-tight text-heading">{title}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-label text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="size-4" aria-hidden />
            {readOnly ? (
              data.submitted_at ? `Dikirim ${new Date(data.submitted_at).toLocaleString("id-ID")}` : "Sudah ditutup"
            ) : remaining === null ? (
              "Menghitung waktu…"
            ) : (
              <span className="tabular-nums">
                Sisa waktu <strong className={cn("font-semibold", lowTime ? "text-danger" : "text-text")}>{clockLabel(remaining)}</strong>
              </span>
            )}
          </span>
          <span className="tabular-nums">
            {answeredCount} dari {questions.length} soal terjawab
          </span>
          <span className="tabular-nums">{totalPoints} poin</span>
        </div>
        <div className="mt-3">
          <Meter value={answeredCount} total={questions.length} tone={answeredCount === questions.length ? "accent" : "warning"} />
        </div>
      </header>

      {autoSubmitted ? (
        <div className="mt-4">
          <InlineAlert tone="warning" title="Waktu pengerjaan habis">
            Jawaban terakhir Anda otomatis dikirim. Nilai akan tampil setelah guru merilis hasil.
          </InlineAlert>
        </div>
      ) : null}

      {saveError ? (
        <div className="mt-4">
          <InlineAlert
            tone="danger"
            title="Jawaban belum tersimpan"
            action={
              <Button size="sm" variant="secondary" onClick={() => void save()} disabled={savingRef.current}>
                Coba simpan lagi
              </Button>
            }
          >
            {saveError}. Jangan tutup halaman ini sebelum jawaban tersimpan.
          </InlineAlert>
        </div>
      ) : null}

      {readOnly && data.result ? (
        <section className="card mt-4 p-5">
          <p className="eyebrow">Hasil</p>
          <div className="mt-2 flex flex-wrap items-end gap-x-6 gap-y-2">
            <p className="font-display text-h1 font-bold tabular-nums text-heading">
              {formatScore(data.result.score)}
              <span className="ml-1 text-h3 font-semibold text-muted">/ {data.result.total_points}</span>
            </p>
            <p className="text-body text-muted">
              Nilai akhir <strong className="text-text tabular-nums">{formatScore(data.result.percentage)}</strong>
            </p>
          </div>
        </section>
      ) : null}

      {readOnly && !data.result ? (
        <div className="mt-4">
          <InlineAlert tone="info" title="Jawaban sudah terkirim">
            Guru sedang memeriksa jawaban esai Anda. Hasil akan muncul di halaman Ujian saya setelah dirilis.
          </InlineAlert>
        </div>
      ) : null}

      <nav aria-label="Navigasi soal" className="mt-5">
        <ol className="flex flex-wrap gap-1.5">
          {questions.map((question, index) => {
            const answered = Boolean((answers[question.id] ?? "").trim());
            return (
              <li key={question.id}>
                <button
                  type="button"
                  onClick={() => setActive(index)}
                  aria-current={index === active ? "step" : undefined}
                  aria-label={`Soal ${index + 1}${answered ? ", terjawab" : ", belum dijawab"}`}
                  className={cn(
                    "grid size-9 place-items-center rounded-control border text-label font-semibold tabular-nums transition-colors",
                    index === active
                      ? "border-accent bg-accent text-on-accent"
                      : answered
                        ? "border-accent/30 bg-accent-soft text-accent-ink"
                        : "border-border bg-surface text-muted hover:border-border-strong hover:text-text",
                  )}
                >
                  {index + 1}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <section className="card mt-4 p-5 sm:p-6" aria-live="polite">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">
              Soal {active + 1} / {questions.length}
            </p>
            <p className="mt-2 text-lead font-medium text-heading">{current.prompt}</p>
          </div>
          <Badge tone="neutral">{current.points} poin</Badge>
        </div>

        <div className="mt-5">
          {current.kind === "multiple_choice" ? (
            <fieldset disabled={readOnly} className="space-y-2">
              <legend className="sr-only">Pilih satu jawaban</legend>
              {current.options.map((option) => {
                const checked = answers[current.id] === option.key;
                return (
                  <label
                    key={option.key}
                    className={cn(
                      "flex min-h-11 cursor-pointer items-start gap-3 rounded-control border p-3 transition-colors",
                      checked ? "border-accent bg-accent-soft" : "border-border hover:border-border-strong",
                      readOnly && "cursor-default",
                    )}
                  >
                    <input
                      type="radio"
                      name={current.id}
                      value={option.key}
                      checked={checked}
                      onChange={() =>
                        setAnswers((prev) => ({ ...prev, [current.id]: option.key }))
                      }
                      className="mt-0.5 size-4 shrink-0 accent-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                    />
                    <span className="text-body text-text">
                      <span className="mr-2 font-semibold uppercase text-muted-2">{option.key}</span>
                      {option.text}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          ) : (
            <Field
              label="Jawaban esai"
              htmlFor={`answer-${current.id}`}
              hint={readOnly ? undefined : `Maksimal 8.000 karakter. Tersimpan otomatis.`}
            >
              <Textarea
                id={`answer-${current.id}`}
                rows={8}
                maxLength={8000}
                readOnly={readOnly}
                value={answers[current.id] ?? ""}
                onChange={(event) =>
                  setAnswers((prev) => ({ ...prev, [current.id]: event.target.value }))
                }
                placeholder="Tulis jawaban Anda di sini…"
              />
            </Field>
          )}
        </div>
      </section>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() => setActive((index) => Math.max(0, index - 1))}
            disabled={active === 0}
            icon={<ArrowLeft className="size-4" aria-hidden />}
          >
            Sebelumnya
          </Button>
          <Button
            variant="secondary"
            onClick={() => setActive((index) => Math.min(questions.length - 1, index + 1))}
            disabled={active === questions.length - 1}
          >
            Berikutnya
            <ArrowRight className="ml-1 size-4" aria-hidden />
          </Button>
        </div>

        {!readOnly ? (
          <Button
            variant="primary"
            loading={submitting}
            onClick={() => setConfirmOpen(true)}
            icon={<Send className="size-4" aria-hidden />}
          >
            Kirim ujian
          </Button>
        ) : null}
      </div>

      <p className="mt-6 text-center text-meta text-muted-2">
        {readOnly
          ? "Ujian ini sudah ditutup dan tidak dapat diubah."
          : `Jawaban tersimpan otomatis${revision !== null ? ` · revisi ${revision}` : ""}`}
      </p>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void submit(false)}
        pending={submitting}
        title="Kirim ujian sekarang?"
        description={
          answeredCount === questions.length
            ? "Semua soal sudah terjawab. Setelah dikirim, jawaban tidak dapat diubah."
            : `${questions.length - answeredCount} soal belum dijawab. Setelah dikirim, jawaban tidak dapat diubah.`
        }
        confirmLabel="Ya, kirim ujian"
      />
    </div>
  );
}

function PlayerFrame({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-3xl">{children}</div>;
}

function SaveIndicator({ state }: { state: SaveState }) {
  const map: Record<SaveState, { label: string; icon: React.ReactNode; tone: string }> = {
    idle: { label: "Siap", icon: <Circle className="size-3.5" aria-hidden />, tone: "text-muted" },
    dirty: { label: "Belum tersimpan", icon: <Circle className="size-3.5" aria-hidden />, tone: "text-warning" },
    saving: { label: "Menyimpan…", icon: <Loader2 className="size-3.5 animate-spin" aria-hidden />, tone: "text-muted" },
    saved: { label: "Tersimpan", icon: <CheckCircle2 className="size-3.5" aria-hidden />, tone: "text-success" },
    error: { label: "Gagal menyimpan", icon: <CloudOff className="size-3.5" aria-hidden />, tone: "text-danger" },
  };
  const item = map[state];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-label font-medium", item.tone)} aria-live="polite">
      {item.icon}
      {item.label}
    </span>
  );
}

function clockLabel(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}
