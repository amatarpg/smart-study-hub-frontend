"use client";

import { BookOpenCheck, FilePlus2, Layers, Plus, Send, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FormRow, Input, Select } from "@/components/ui/field";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineAlert } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { formatDateTime, statusLabel, statusTone } from "@/lib/format";
import { useFormErrors } from "@/lib/forms";
import { useApi } from "@/lib/hooks";
import { questionsQuery } from "@/lib/queries";
import type {
  Group,
  GroupTeacher,
  Module,
  ModuleDetail as ModuleDetailType,
  Question,
  Subject,
  Teacher,
  Version,
} from "@/lib/types";

interface Props {
  periodId: string;
  groups: Group[];
  subjects: Subject[];
  teachers: Teacher[];
  gradeLevels: number[];
  isAdmin: boolean;
  currentUserId: string;
  onGroupsChanged: () => void;
}

export function ModulesTab({
  periodId,
  groups,
  subjects,
  teachers,
  gradeLevels,
  isAdmin,
  currentUserId,
  onGroupsChanged,
}: Props) {
  const toast = useToast();
  const [selectedGroup, setSelectedGroup] = useState("");
  const effectiveGroup = selectedGroup || groups[0]?.id || "";
  const modules = useApi<Module[]>(
    effectiveGroup ? `exam-modules?group_id=${effectiveGroup}&limit=100` : null,
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const [groupOpen, setGroupOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [nextCoordinator, setNextCoordinator] = useState("");
  const [managePending, setManagePending] = useState(false);
  const [manageError, setManageError] = useState<string | null>(null);
  const [groupSubject, setGroupSubject] = useState("");
  const [groupGrade, setGroupGrade] = useState(String(gradeLevels[0] ?? 10));
  const [coordinator, setCoordinator] = useState("");
  const [groupPending, setGroupPending] = useState(false);
  const groupForm = useFormErrors();

  const subjectMap = new Map(subjects.map((row) => [row.id, row]));
  const teacherMap = new Map(teachers.map((row) => [row.user_id, row]));
  const group = groups.find((row) => row.id === effectiveGroup);

  async function createModule(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!title.trim()) {
      setFormError("Judul modul wajib diisi.");
      return;
    }
    setPending(true);
    try {
      await api("exam-modules", { method: "POST", body: { group_id: effectiveGroup, title: title.trim() } });
      toast.success("Modul dibuat", "Tambahkan soal yang sudah disetujui lalu terbitkan.");
      setCreateOpen(false);
      setTitle("");
      modules.refetch();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Modul gagal dibuat");
    } finally {
      setPending(false);
    }
  }

  const groupTeachers = useApi<GroupTeacher[]>(
    manageOpen && group ? `coordination-groups/${group.id}/teachers` : null,
  );

  async function changeCoordinator(event: React.FormEvent) {
    event.preventDefault();
    if (!group) return;
    setManageError(null);
    setManagePending(true);
    try {
      await api(`coordination-groups/${group.id}/coordinator`, {
        method: "PUT",
        body: { coordinator_id: nextCoordinator || null, expected_revision: group.revision },
      });
      toast.success("Koordinator diperbarui", nextCoordinator ? "Guru baru kini memegang kelompok ini." : "Kelompok kini tanpa koordinator.");
      setManageOpen(false);
      setNextCoordinator("");
      onGroupsChanged();
      groupTeachers.refetch();
    } catch (cause) {
      setManageError(cause instanceof Error ? cause.message : "Gagal mengubah koordinator");
    } finally {
      setManagePending(false);
    }
  }

  async function createGroup(event: React.FormEvent) {
    event.preventDefault();
    groupForm.reset();
    if (!groupSubject || !coordinator) {
      groupForm.capture(new Error("Pilih mata pelajaran dan koordinator."));
      return;
    }
    setGroupPending(true);
    try {
      await api("coordination-groups", {
        method: "POST",
        body: {
          period_id: periodId,
          subject_id: groupSubject,
          grade_level: Number(groupGrade),
          coordinator_id: coordinator,
        },
      });
      toast.success("Kelompok koordinasi dibuat");
      setGroupOpen(false);
      setGroupSubject("");
      setCoordinator("");
      onGroupsChanged();
    } catch (cause) {
      groupForm.capture(cause);
    } finally {
      setGroupPending(false);
    }
  }

  return (
    <>
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="text-h3 font-semibold">Modul ujian</h2>
            <p className="mt-1 text-label text-muted">
              Susun soal menjadi satu paket, terbitkan versi, lalu jadwalkan sebagai ujian kelas.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isAdmin ? (
              <Button variant="secondary" icon={<Users className="size-4" aria-hidden />} onClick={() => { groupForm.reset(); setGroupOpen(true); }} disabled={!periodId || subjects.length === 0 || teachers.length === 0}>
                Kelompok baru
              </Button>
            ) : null}
            <Button
              variant="primary"
              icon={<Plus className="size-4" aria-hidden />}
              onClick={() => { setFormError(null); setCreateOpen(true); }}
              disabled={!effectiveGroup}
            >
              Modul baru
            </Button>
          </div>
        </div>
        <div className="p-5">
          {groups.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Belum ada kelompok koordinasi"
              description="Kelompok menyatukan mata pelajaran dan tingkat. Koordinator kelompok mengelola soal dan modul."
              compact
              action={
                isAdmin ? (
                  <Button size="sm" variant="primary" onClick={() => { groupForm.reset(); setGroupOpen(true); }} disabled={!periodId || subjects.length === 0 || teachers.length === 0}>
                    Buat kelompok
                  </Button>
                ) : (
                  <span className="text-meta text-muted">Minta admin sekolah membuat kelompok.</span>
                )
              }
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
                {group ? (
                  <div className="flex flex-wrap items-center gap-2 text-meta text-muted">
                    <Badge tone={group.coordinator_id === currentUserId ? "accent" : "neutral"}>
                      {group.coordinator_id === currentUserId
                        ? "Anda koordinator"
                        : `Koordinator: ${teacherMap.get(group.coordinator_id ?? "")?.member.full_name ?? "belum ditunjuk"}`}
                    </Badge>
                    {isAdmin ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setNextCoordinator(group.coordinator_id ?? "");
                          setManageError(null);
                          setManageOpen(true);
                        }}
                      >
                        Kelola grup
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {modules.error ? (
                <ErrorState message={modules.error} onRetry={modules.refetch} compact />
              ) : modules.loading && !modules.data ? (
                <div className="space-y-2">
                  <div className="skeleton h-16 w-full" />
                  <div className="skeleton h-16 w-full" />
                </div>
              ) : (modules.data?.length ?? 0) === 0 ? (
                <EmptyState
                  icon={Layers}
                  title="Belum ada modul"
                  description="Buat modul, tambahkan soal yang sudah disetujui, lalu terbitkan versinya."
                  compact
                  action={<Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>Buat modul</Button>}
                />
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {modules.data?.map((module) => (
                    <li key={module.id}>
                      <button
                        type="button"
                        onClick={() => setDetailId(module.id)}
                        className="group flex w-full items-start justify-between gap-3 rounded-panel border bg-surface p-4 text-left transition-colors hover:border-accent/40 hover:bg-accent-soft/20"
                      >
                        <span className="min-w-0">
                          <span className="block text-label font-semibold text-heading">{module.title}</span>
                          <span className="mt-1 block text-meta text-muted">
                            {module.published_count} versi terbit · revisi {module.revision}
                          </span>
                        </span>
                        <BookOpenCheck className="mt-0.5 size-4 shrink-0 text-muted group-hover:text-accent" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </section>

      <Modal
        open={manageOpen}
        onClose={() => setManageOpen(false)}
        title="Kelola grup"
        description={
          group
            ? `${subjectMap.get(group.subject_id)?.name ?? "Mapel"} · tingkat ${group.grade_level}`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setManageOpen(false)} disabled={managePending}>
              Batal
            </Button>
            <Button variant="primary" loading={managePending} onClick={changeCoordinator}>
              Simpan koordinator
            </Button>
          </>
        }
      >
        <form className="space-y-4" onSubmit={changeCoordinator}>
          <div>
            <p className="text-meta uppercase tracking-[0.06em] text-muted">Guru di kelompok ini</p>
            {groupTeachers.error ? (
              <ErrorState message={groupTeachers.error} onRetry={groupTeachers.refetch} compact />
            ) : groupTeachers.loading && !groupTeachers.data ? (
              <div className="skeleton mt-2 h-12 w-full" />
            ) : (groupTeachers.data?.length ?? 0) === 0 ? (
              <p className="mt-2 text-label text-muted">Belum ada guru yang ditugaskan ke kelompok ini.</p>
            ) : (
              <ul className="mt-2 divide-y rounded-panel border">
                {groupTeachers.data?.map((teacher) => (
                  <li key={teacher.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <span className="text-label">{teacher.full_name}</span>
                    {teacher.is_coordinator ? <Badge tone="accent">Koordinator</Badge> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Field label="Koordinator" htmlFor="group-next-coordinator" hint="Kosongkan untuk melepas koordinator lama.">
            <Select
              id="group-next-coordinator"
              value={nextCoordinator}
              onChange={(e) => setNextCoordinator(e.target.value)}
            >
              <option value="">Tanpa koordinator</option>
              {teachers.map((teacher) => (
                <option key={teacher.user_id} value={teacher.user_id}>
                  {teacher.member.full_name}
                </option>
              ))}
            </Select>
          </Field>
          {manageError ? <InlineAlert tone="danger" title="Gagal menyimpan">{manageError}</InlineAlert> : null}
        </form>
      </Modal>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Modul baru"
        description={group ? `${subjectMap.get(group.subject_id)?.name ?? "Mapel"} · tingkat ${group.grade_level}` : undefined}
        footer={
          <>
            <Button onClick={() => setCreateOpen(false)} disabled={pending}>Batal</Button>
            <Button variant="primary" type="submit" form="module-form" loading={pending}>Buat modul</Button>
          </>
        }
      >
        <form id="module-form" onSubmit={createModule} className="space-y-4">
          {formError ? <InlineAlert tone="danger">{formError}</InlineAlert> : null}
          <Field label="Judul modul" htmlFor="module-title" required hint="Contoh: Ujian tengah semester — Aljabar">
            <Input id="module-title" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
        </form>
      </Modal>

      <Modal
        open={groupOpen}
        onClose={() => setGroupOpen(false)}
        title="Kelompok koordinasi baru"
        description="Satu kelompok untuk satu mata pelajaran dan satu tingkat pada semester ini."
        footer={
          <>
            <Button onClick={() => setGroupOpen(false)} disabled={groupPending}>Batal</Button>
            <Button variant="primary" type="submit" form="group-form" loading={groupPending}>Buat kelompok</Button>
          </>
        }
      >
        <form id="group-form" onSubmit={createGroup} className="space-y-4">
          {groupForm.message ? <InlineAlert tone="danger">{groupForm.message}</InlineAlert> : null}
          <FormRow>
            <Field label="Mata pelajaran" htmlFor="group-subject" required error={groupForm.fields.subject_id}>
              <Select id="group-subject" required value={groupSubject} onChange={(e) => setGroupSubject(e.target.value)}>
                <option value="">Pilih mapel</option>
                {subjects.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
              </Select>
            </Field>
            <Field label="Tingkat" htmlFor="group-grade" required>
              <Select id="group-grade" value={groupGrade} onChange={(e) => setGroupGrade(e.target.value)}>
                {gradeLevels.map((level) => <option key={level} value={level}>Tingkat {level}</option>)}
              </Select>
            </Field>
          </FormRow>
          <Field label="Koordinator" htmlFor="group-coordinator" required error={groupForm.fields.coordinator_id}>
            <Select id="group-coordinator" required value={coordinator} onChange={(e) => setCoordinator(e.target.value)}>
              <option value="">Pilih guru</option>
              {teachers.map((row) => <option key={row.user_id} value={row.user_id}>{row.member.full_name}</option>)}
            </Select>
          </Field>
        </form>
      </Modal>

      {detailId && effectiveGroup ? (
        <ModuleDetailModal
          moduleId={detailId}
          groupId={effectiveGroup}
          onClose={() => setDetailId(null)}
          onChanged={() => modules.refetch()}
        />
      ) : null}
    </>
  );
}

function ModuleDetailModal({
  moduleId,
  groupId,
  onClose,
  onChanged,
}: {
  moduleId: string;
  groupId: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const detail = useApi<ModuleDetailType>(`exam-modules/${moduleId}`);
  const approved = useApi<Question[]>(questionsQuery(groupId, "approved"));
  const versions = useApi<Version[]>(`exam-modules/${moduleId}/versions?limit=100`);
  const [questionId, setQuestionId] = useState("");
  const [points, setPoints] = useState("1");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);

  const items = detail.data?.items ?? [];
  const questionMap = new Map((approved.data ?? []).map((row) => [row.id, row]));
  const totalPoints = items.reduce((sum, item) => sum + item.points, 0);
  const available = (approved.data ?? []).filter((row) => !items.some((item) => item.question_id === row.id));

  if (detail.loading && !detail.data) {
    return <Modal open onClose={onClose} title="Modul"><PageSkeleton rows={2} /></Modal>;
  }
  if (detail.error || !detail.data) {
    return (
      <Modal open onClose={onClose} title="Modul">
        <ErrorState message={detail.error ?? "Modul tidak ditemukan"} onRetry={detail.refetch} />
      </Modal>
    );
  }

  const module = detail.data;

  async function updateItems(nextItems: ModuleDetailType["items"]) {
    setError(null);
    setPending(true);
    try {
      await api(`exam-modules/${moduleId}`, {
        method: "PUT",
        body: { expected_revision: module.revision, items: nextItems },
      });
      detail.refetch();
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Modul gagal diperbarui");
    } finally {
      setPending(false);
    }
  }

  async function addItem(event: React.FormEvent) {
    event.preventDefault();
    const question = questionMap.get(questionId);
    if (!question) {
      setError("Pilih soal yang sudah disetujui.");
      return;
    }
    const value = Number(points);
    if (!Number.isFinite(value) || value < 1) {
      setError("Poin minimal 1.");
      return;
    }
    await updateItems([
      ...items,
      { question_id: question.id, question_revision: question.revision, points: value },
    ]);
    setQuestionId("");
    setPoints("1");
  }

  async function publish() {
    setPending(true);
    setError(null);
    try {
      await api(`exam-modules/${moduleId}/publish`, {
        method: "POST",
        body: { expected_revision: module.revision },
      });
      toast.success("Modul diterbitkan", "Versi baru siap dipakai untuk ujian kelas.");
      setConfirmPublish(false);
      detail.refetch();
      versions.refetch();
      onChanged();
    } catch (cause) {
      toast.error("Modul gagal diterbitkan", cause instanceof Error ? cause.message : undefined);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title={module.title}
        description={`${items.length} soal · ${totalPoints} poin · revisi ${module.revision}`}
        size="lg"
        footer={
          <>
            <Button onClick={onClose} disabled={pending}>Tutup</Button>
            <Button
              variant="primary"
              icon={<Send className="size-4" aria-hidden />}
              onClick={() => setConfirmPublish(true)}
              disabled={items.length === 0 || pending}
            >
              Terbitkan versi
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          {error ? <InlineAlert tone="danger">{error}</InlineAlert> : null}
          <section>
            <h3 className="text-label font-semibold text-heading">Soal dalam modul</h3>
            {items.length === 0 ? (
              <div className="mt-2">
                <EmptyState title="Modul masih kosong" description="Tambahkan soal yang sudah disetujui di bank soal kelompok ini." compact />
              </div>
            ) : (
              <ol className="mt-2 space-y-2">
                {items.map((item, index) => {
                  const question = questionMap.get(item.question_id);
                  return (
                    <li key={item.question_id} className="flex items-start gap-3 rounded-panel border p-3">
                      <span className="num mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 text-meta font-semibold text-muted">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-label text-text">
                          {question?.content.prompt ?? `Soal ${item.question_id.slice(0, 8)}`}
                        </p>
                        <p className="mt-1 text-meta text-muted">
                          {question?.content.kind === "essay" ? "Esai" : "Pilihan ganda"} · {item.points} poin
                        </p>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Keluarkan soal dari modul"
                        disabled={pending}
                        onClick={() => void updateItems(items.filter((row) => row.question_id !== item.question_id))}
                      >
                        <Trash2 className="size-3.5 text-danger" aria-hidden />
                      </Button>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <form onSubmit={addItem} className="flex flex-wrap items-end gap-2 rounded-panel border bg-surface-2/40 p-3">
            <div className="min-w-48 flex-1">
              <Field label="Tambah soal disetujui" htmlFor="module-question" required>
                <Select id="module-question" required value={questionId} onChange={(e) => setQuestionId(e.target.value)} disabled={available.length === 0}>
                  <option value="">{approved.loading ? "Memuat…" : available.length === 0 ? "Tidak ada soal tersisa" : "Pilih soal"}</option>
                  {available.map((question) => (
                    <option key={question.id} value={question.id}>
                      {question.content.prompt.slice(0, 70)}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="w-24">
              <Field label="Poin" htmlFor="module-points" required>
                <Input id="module-points" type="number" min={1} max={100} value={points} onChange={(e) => setPoints(e.target.value)} />
              </Field>
            </div>
            <Button type="submit" variant="secondary" loading={pending} disabled={!questionId}>
              <FilePlus2 className="size-4" aria-hidden />
              Tambah
            </Button>
          </form>

          <section>
            <h3 className="text-label font-semibold text-heading">Versi terbit</h3>
            {(versions.data?.length ?? 0) === 0 ? (
              <p className="mt-2 text-label text-muted">Belum ada versi. Terbitkan modul agar bisa dipakai pada ujian.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {versions.data?.map((version) => (
                  <li key={version.id} className="flex items-center justify-between gap-3 rounded-control border px-3 py-2">
                    <span className="text-label">Versi {version.version} · {version.snapshot?.total_points ?? 0} poin</span>
                    <span className="text-meta text-muted">{formatDateTime(version.published_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmPublish}
        onClose={() => setConfirmPublish(false)}
        onConfirm={() => void publish()}
        title="Terbitkan versi modul?"
        description="Versi ini dikunci sebagai snapshot. Perubahan berikutnya membuat revisi baru dan perlu diterbitkan ulang."
        confirmLabel="Terbitkan"
        pending={pending}
      />
    </>
  );
}
