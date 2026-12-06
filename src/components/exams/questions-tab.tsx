"use client";

import { CheckCircle2, CircleHelp, Eye, PenLine, Plus, Send, XCircle } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FormRow, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState, InlineAlert } from "@/components/ui/states";
import { DataTable, type Column } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { statusLabel, statusTone } from "@/lib/format";
import { useFormErrors } from "@/lib/forms";
import { useApi } from "@/lib/hooks";
import { questionsQuery } from "@/lib/queries";
import type { Choice, Group, Question, QuestionContent, Subject } from "@/lib/types";

interface Props {
  groups: Group[];
  subjects: Subject[];
  currentUserId: string;
  isAdmin: boolean;
}

const OPTION_KEYS = ["A", "B", "C", "D", "E", "F"];

export function QuestionsTab({ groups, subjects, currentUserId, isAdmin }: Props) {
  const toast = useToast();
  const [selectedGroup, setSelectedGroup] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const effectiveGroup = selectedGroup || groups[0]?.id || "";
  const query = useApi<Question[]>(
    effectiveGroup ? questionsQuery(effectiveGroup, statusFilter) : null,
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Question | null>(null);
  const [reviewing, setReviewing] = useState<Question | null>(null);
  const [detail, setDetail] = useState<Question | null>(null);
  const [pending, setPending] = useState(false);

  const group = groups.find((row) => row.id === effectiveGroup);
  const subjectMap = new Map(subjects.map((row) => [row.id, row]));
  const canReview = Boolean(isAdmin || (group && group.coordinator_id === currentUserId));

  async function submitQuestion(question: Question) {
    setPending(true);
    try {
      await api(`questions/${question.id}/submit`, {
        method: "POST",
        body: { expected_revision: question.revision },
      });
      toast.success("Soal diajukan", "Koordinator kelompok akan meninjau soal ini.");
      query.refetch();
    } catch (cause) {
      toast.error("Soal gagal diajukan", cause instanceof Error ? cause.message : undefined);
    } finally {
      setPending(false);
    }
  }

  const columns: Column<Question>[] = [
    {
      key: "prompt",
      header: "Soal",
      primary: true,
      render: (row) => (
        <div className="max-w-[42rem]">
          <p className="line-clamp-2 text-label font-medium text-heading">{row.content.prompt}</p>
          <p className="mt-1 text-meta text-muted">
            {row.content.kind === "essay" ? "Esai" : `${row.content.options.length} pilihan`} · revisi {row.revision}
            {row.review_note ? ` · ${row.review_note}` : ""}
          </p>
        </div>
      ),
    },
    { key: "kind", header: "Jenis", render: (row) => (row.content.kind === "essay" ? "Esai" : "Pilihan ganda"), hideOnCard: true },
    {
      key: "status",
      header: "Status",
      render: (row) => <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <div className="flex flex-wrap justify-end gap-1">
          {row.status === "draft" || row.status === "rejected" ? (
            <Button size="sm" variant="secondary" loading={pending} onClick={() => void submitQuestion(row)}>
              <Send className="size-3.5" aria-hidden />
              Ajukan
            </Button>
          ) : null}
          {row.status === "submitted" && canReview ? (
            <Button size="sm" variant="secondary" onClick={() => setReviewing(row)}>
              Tinjau
            </Button>
          ) : null}
          <Button
            size="icon"
            variant="ghost"
            aria-label="Lihat detail soal"
            onClick={() => setDetail(row)}
          >
            <Eye className="size-3.5" aria-hidden />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Ubah soal"
            onClick={() => {
              setEditing(row);
              setFormOpen(true);
            }}
          >
            <PenLine className="size-3.5" aria-hidden />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="text-h3 font-semibold">Bank soal</h2>
            <p className="mt-1 text-label text-muted">
              Soal disusun per kelompok. Ajukan untuk ditinjau, lalu pakai yang disetujui di modul.
            </p>
          </div>
          <Button
            variant="primary"
            icon={<Plus className="size-4" aria-hidden />}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            disabled={!effectiveGroup}
          >
            Soal baru
          </Button>
        </div>
        <div className="p-5">
          {groups.length === 0 ? (
            <EmptyState
              icon={CircleHelp}
              title="Belum ada kelompok"
              description="Bank soal dikelola per kelompok mata pelajaran dan tingkat. Buat kelompok di tab Modul."
              compact
            />
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <div className="w-full max-w-sm">
                  <Select aria-label="Pilih kelompok" value={effectiveGroup} onChange={(e) => setSelectedGroup(e.target.value)}>
                    {groups.map((row) => (
                      <option key={row.id} value={row.id}>
                        {subjectMap.get(row.subject_id)?.name ?? "Mapel"} · tingkat {row.grade_level}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="w-52">
                  <Select aria-label="Filter status soal" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="all">Semua status</option>
                    <option value="draft">Draf</option>
                    <option value="submitted">Menunggu tinjauan</option>
                    <option value="approved">Disetujui</option>
                    <option value="rejected">Ditolak</option>
                  </Select>
                </div>
                {group ? (
                  <Badge tone={canReview ? "accent" : "neutral"}>
                    {canReview ? "Anda bisa meninjau" : "Peninjauan oleh koordinator"}
                  </Badge>
                ) : null}
              </div>

              {query.error ? (
                <ErrorState message={query.error} onRetry={query.refetch} compact />
              ) : (
                <DataTable
                  columns={columns}
                  rows={query.data ?? []}
                  rowKey={(row) => row.id}
                  loading={query.loading}
                  empty={
                    <EmptyState
                      icon={CircleHelp}
                      title={statusFilter === "all" ? "Belum ada soal" : "Tidak ada soal pada status ini"}
                      description="Tulis soal pilihan ganda atau esai, lalu ajukan untuk ditinjau koordinator."
                      compact
                      action={
                        statusFilter === "all" ? (
                          <Button size="sm" variant="primary" onClick={() => { setEditing(null); setFormOpen(true); }}>
                            Tulis soal
                          </Button>
                        ) : undefined
                      }
                    />
                  }
                />
              )}
            </>
          )}
        </div>
      </section>

      {formOpen ? (
        <QuestionForm
          key={editing?.id ?? "new"}
          groupId={effectiveGroup}
          question={editing}
          onClose={() => setFormOpen(false)}
          onSaved={() => query.refetch()}
        />
      ) : null}

      {detail ? <QuestionDetail question={detail} onClose={() => setDetail(null)} /> : null}

      {reviewing ? (
        <ReviewModal
          question={reviewing}
          onClose={() => setReviewing(null)}
          onSaved={() => {
            setReviewing(null);
            query.refetch();
          }}
        />
      ) : null}
    </>
  );
}

function QuestionDetail({ question, onClose }: { question: Question; onClose: () => void }) {
  const query = useApi<Question>(`questions/${question.id}`);

  return (
    <Modal
      open
      onClose={onClose}
      title="Detail soal"
      description="Diambil langsung dari GET /questions/{id} saat dibuka."
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Tutup
        </Button>
      }
    >
      {query.loading ? (
        <p className="text-label text-muted">Memuat detail soal…</p>
      ) : query.error ? (
        <ErrorState message={query.error} onRetry={query.refetch} compact />
      ) : query.data ? (
        <QuestionBody question={query.data} />
      ) : null}
    </Modal>
  );
}

function QuestionBody({ question }: { question: Question }) {
  const content = question.content;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={statusTone(question.status)}>{statusLabel(question.status)}</Badge>
        <Badge tone="neutral">{content.kind === "essay" ? "Esai" : "Pilihan ganda"}</Badge>
        <span className="text-meta text-muted">revisi {question.revision}</span>
      </div>
      <p className="whitespace-pre-wrap text-label text-heading">{content.prompt}</p>
      {content.kind === "multiple_choice" ? (
        <ul className="space-y-2">
          {content.options.map((option) => {
            const correct = option.key === content.correct_option;
            return (
              <li
                key={option.key}
                className={
                  correct
                    ? "flex items-start gap-3 rounded-panel border border-success/30 bg-success-soft px-3 py-2.5"
                    : "flex items-start gap-3 rounded-panel border px-3 py-2.5"
                }
              >
                <span className="font-mono text-meta font-semibold">{option.key}</span>
                <span className="min-w-0 flex-1 text-label">{option.text}</span>
                {correct ? (
                  <span className="flex items-center gap-1 text-meta font-semibold text-success">
                    <CheckCircle2 className="size-3.5" aria-hidden />
                    Benar
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="rounded-panel border bg-surface-2/50 p-3">
          <p className="text-meta uppercase tracking-[0.06em] text-muted">Rubrik penilaian</p>
          <p className="mt-1 whitespace-pre-wrap text-label">{content.rubric || "Belum diisi."}</p>
        </div>
      )}
      {question.review_note ? (
        <InlineAlert tone="warning" title="Catatan peninjau">
          {question.review_note}
        </InlineAlert>
      ) : null}
    </div>
  );
}

function QuestionForm({
  groupId,
  question,
  onClose,
  onSaved,
}: {
  groupId: string;
  question: Question | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const form = useFormErrors();
  const [kind, setKind] = useState<"multiple_choice" | "essay">(question?.content.kind ?? "multiple_choice");
  const [prompt, setPrompt] = useState(question?.content.prompt ?? "");
  const [options, setOptions] = useState<Choice[]>(
    question?.content.options?.length
      ? question.content.options
      : OPTION_KEYS.slice(0, 4).map((key) => ({ key, text: "" })),
  );
  const [correct, setCorrect] = useState(question?.content.correct_option ?? "A");
  const [rubric, setRubric] = useState(question?.content.rubric ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setOption(key: string, text: string) {
    setOptions((current) => current.map((option) => (option.key === key ? { ...option, text } : option)));
  }

  function addOption() {
    if (options.length >= OPTION_KEYS.length) return;
    setOptions((current) => [...current, { key: OPTION_KEYS[current.length], text: "" }]);
  }

  function removeOption(key: string) {
    if (options.length <= 2) return;
    const next = options.filter((option) => option.key !== key);
    setOptions(next);
    if (correct === key) setCorrect(next[0]?.key ?? "A");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    form.reset();
    setError(null);
    if (!prompt.trim()) {
      setError("Teks soal wajib diisi.");
      return;
    }
    if (kind === "multiple_choice") {
      if (options.some((option) => !option.text.trim())) {
        setError("Lengkapi teks setiap pilihan jawaban.");
        return;
      }
      if (!options.some((option) => option.key === correct)) {
        setError("Pilih satu jawaban benar.");
        return;
      }
    }
    const content: QuestionContent = {
      kind,
      prompt: prompt.trim(),
      options: kind === "multiple_choice" ? options.map((option) => ({ key: option.key, text: option.text.trim() })) : [],
      correct_option: kind === "multiple_choice" ? correct : null,
      rubric: kind === "essay" ? rubric.trim() || null : null,
    };
    setPending(true);
    try {
      if (question) {
        await api(`questions/${question.id}`, {
          method: "PUT",
          body: { expected_revision: question.revision, content },
        });
        toast.success("Soal diperbarui");
      } else {
        await api("questions", { method: "POST", body: { group_id: groupId, content } });
        toast.success("Soal dibuat", "Ajukan soal agar bisa ditinjau dan dipakai di modul.");
      }
      onSaved();
      onClose();
    } catch (cause) {
      form.capture(cause);
      setError(cause instanceof Error ? cause.message : "Soal gagal disimpan");
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={question ? "Ubah soal" : "Soal baru"}
      description="Soal yang disetujui bisa dipakai di modul ujian kelompok ini."
      size="lg"
      footer={
        <>
          <Button onClick={onClose} disabled={pending}>Batal</Button>
          <Button variant="primary" type="submit" form="question-form" loading={pending}>
            {question ? "Simpan perubahan" : "Buat soal"}
          </Button>
        </>
      }
    >
      <form id="question-form" onSubmit={save} className="space-y-4">
        {form.message || error ? <InlineAlert tone="danger">{form.message ?? error}</InlineAlert> : null}
        <Field label="Jenis soal" htmlFor="question-kind" required>
          <Select id="question-kind" value={kind} onChange={(e) => setKind(e.target.value as "multiple_choice" | "essay")}>
            <option value="multiple_choice">Pilihan ganda</option>
            <option value="essay">Esai</option>
          </Select>
        </Field>
        <Field label="Teks soal" htmlFor="question-prompt" required error={form.fields.prompt}>
          <Textarea id="question-prompt" required maxLength={4000} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Tulis pertanyaan lengkap…" />
        </Field>

        {kind === "multiple_choice" ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-label font-semibold text-heading">Pilihan jawaban</p>
              <Button type="button" size="sm" variant="ghost" onClick={addOption} disabled={options.length >= OPTION_KEYS.length}>
                <Plus className="size-3.5" aria-hidden />
                Pilihan
              </Button>
            </div>
            {options.map((option) => (
              <div key={option.key} className="flex items-end gap-2">
                <div className="w-20">
                  <Field label={`Pilihan ${option.key}`} htmlFor={`option-${option.key}`}>
                    <Input
                      id={`option-${option.key}`}
                      aria-label={`Teks pilihan ${option.key}`}
                      value={option.text}
                      onChange={(e) => setOption(option.key, e.target.value)}
                      placeholder="Teks"
                    />
                  </Field>
                </div>
                <div className="flex-1">
                  <Field label="Jawaban benar" htmlFor={`correct-${option.key}`}>
                    <input
                      id={`correct-${option.key}`}
                      type="radio"
                      name="correct"
                      checked={correct === option.key}
                      onChange={() => setCorrect(option.key)}
                      className="mt-3 size-4 accent-[var(--accent)]"
                      aria-label={`Tandai ${option.key} sebagai jawaban benar`}
                    />
                  </Field>
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => removeOption(option.key)}
                  disabled={options.length <= 2}
                  aria-label={`Hapus pilihan ${option.key}`}
                >
                  <XCircle className="size-4 text-danger" aria-hidden />
                </Button>
              </div>
            ))}
            <p className="text-meta text-muted">Tandai satu pilihan sebagai jawaban benar.</p>
          </div>
        ) : (
          <Field label="Rubrik penilaian" htmlFor="question-rubric" hint="Panduan singkat untuk guru saat menilai.">
            <Textarea id="question-rubric" maxLength={2000} value={rubric} onChange={(e) => setRubric(e.target.value)} />
          </Field>
        )}
      </form>
    </Modal>
  );
}

function ReviewModal({
  question,
  onClose,
  onSaved,
}: {
  question: Question;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [decision, setDecision] = useState<"approve" | "reject">("approve");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);
    setPending(true);
    try {
      await api(`questions/${question.id}/review`, {
        method: "POST",
        body: { expected_revision: question.revision, decision, note: note.trim() || null },
      });
      toast.success(decision === "approve" ? "Soal disetujui" : "Soal ditolak", decision === "approve" ? "Soal siap dipakai di modul." : "Penulis dapat memperbaiki lalu mengajukan lagi.");
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Tinjauan gagal disimpan");
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Tinjau soal"
      description={question.content.prompt.slice(0, 120)}
      footer={
        <>
          <Button onClick={onClose} disabled={pending}>Tutup</Button>
          <Button variant="primary" onClick={() => void save()} loading={pending}>
            Simpan tinjauan
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error ? <InlineAlert tone="danger">{error}</InlineAlert> : null}
        <div className="rounded-panel border bg-surface-2/40 p-4">
          <p className="text-label text-text">{question.content.prompt}</p>
          {question.content.kind === "essay" ? (
            <p className="mt-2 text-meta text-muted">Esai · rubrik: {question.content.rubric ?? "tidak ada"}</p>
          ) : (
            <ul className="mt-2 space-y-1 text-meta text-muted">
              {question.content.options.map((option) => (
                <li key={option.key} className={option.key === question.content.correct_option ? "font-semibold text-success" : ""}>
                  {option.key}. {option.text}
                </li>
              ))}
            </ul>
          )}
        </div>
        <FormRow>
          <Button
            type="button"
            variant={decision === "approve" ? "primary" : "secondary"}
            onClick={() => setDecision("approve")}
            aria-pressed={decision === "approve"}
          >
            <CheckCircle2 className="size-4" aria-hidden />
            Setujui
          </Button>
          <Button
            type="button"
            variant={decision === "reject" ? "danger" : "secondary"}
            onClick={() => setDecision("reject")}
            aria-pressed={decision === "reject"}
          >
            <XCircle className="size-4" aria-hidden />
            Tolak
          </Button>
        </FormRow>
        <Field label="Catatan" htmlFor="review-note" hint={decision === "reject" ? "Jelaskan bagian yang perlu diperbaiki." : "Opsional."}>
          <Textarea id="review-note" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
