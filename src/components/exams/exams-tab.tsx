"use client";

import { CalendarPlus, ClipboardList, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FormRow, Input, Select } from "@/components/ui/field";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState, InlineAlert } from "@/components/ui/states";
import { DataTable, type Column } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { formatDate, fromLocalInput, statusLabel, statusTone, toLocalInput } from "@/lib/format";
import { useFormErrors } from "@/lib/forms";
import { useApi } from "@/lib/hooks";
import { ExamDetail } from "@/components/exams/exam-detail";
import type {
  Assignment,
  ClassExam,
  ClassRoom,
  Group,
  Module,
  Subject,
  Version,
} from "@/lib/types";

interface Props {
  periodId: string;
  classes: ClassRoom[];
  subjects: Subject[];
  groups: Group[];
  assignments: Assignment[];
}

function defaultWindow() {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(8, 0, 0, 0);
  const end = new Date(start);
  end.setHours(10, 0, 0, 0);
  return { start: toLocalInput(start.toISOString()), end: toLocalInput(end.toISOString()) };
}

export function ExamsTab({ periodId, classes, subjects, groups, assignments }: Props) {
  const toast = useToast();
  const query = useApi<ClassExam[]>(periodId ? `class-exams?period_id=${periodId}&limit=100` : null);
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<ClassExam | null>(null);
  const [assignmentId, setAssignmentId] = useState("");
  const [groupId, setGroupId] = useState("");
  const [moduleId, setModuleId] = useState("");
  const [versionId, setVersionId] = useState("");
  const [windowValue, setWindowValue] = useState(defaultWindow);
  const [duration, setDuration] = useState("90");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const modulesQuery = useApi<Module[]>(groupId ? `exam-modules?group_id=${groupId}&limit=100` : null);
  const versionsQuery = useApi<Version[]>(
    moduleId ? `exam-modules/${moduleId}/versions?limit=100` : null,
  );
  const form = useFormErrors();

  const classMap = new Map(classes.map((row) => [row.id, row]));
  const subjectMap = new Map(subjects.map((row) => [row.id, row]));
  const assignmentMap = new Map(assignments.map((row) => [row.id, row]));
  const examRows = [...(query.data ?? [])].sort(
    (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
  );

  function openCreate() {
    setAssignmentId("");
    setGroupId("");
    setModuleId("");
    setVersionId("");
    setWindowValue(defaultWindow());
    setDuration("90");
    setError(null);
    form.reset();
    setOpen(true);
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    form.reset();
    const starts = fromLocalInput(windowValue.start);
    const ends = fromLocalInput(windowValue.end);
    if (!assignmentId || !versionId) {
      setError("Pilih penugasan dan versi modul terlebih dahulu.");
      return;
    }
    if (!starts || !ends) {
      setError("Waktu ujian wajib diisi.");
      return;
    }
    if (new Date(ends).getTime() <= new Date(starts).getTime()) {
      setError("Waktu selesai harus setelah waktu mulai.");
      return;
    }
    setPending(true);
    try {
      await api("class-exams", {
        method: "POST",
        body: {
          assignment_id: assignmentId,
          module_version_id: versionId,
          starts_at: starts,
          ends_at: ends,
          duration_minutes: Number(duration) || 90,
        },
      });
      toast.success("Ujian dibuat", "Periksa jadwal lalu terbitkan agar siswa bisa mulai.");
      setOpen(false);
      query.refetch();
    } catch (cause) {
      form.capture(cause);
      setError(cause instanceof Error ? cause.message : "Ujian gagal dibuat");
    } finally {
      setPending(false);
    }
  }

  const columns: Column<ClassExam>[] = [
    {
      key: "subject",
      header: "Mata pelajaran",
      primary: true,
      render: (row) => {
        const assignment = assignmentMap.get(row.assignment_id);
        return (
          <div>
            <p className="font-semibold">
              {assignment ? subjectMap.get(assignment.subject_id)?.name ?? "Mata pelajaran" : "Ujian kelas"}
            </p>
            <p className="text-meta text-muted">{classMap.get(row.class_id)?.name ?? "Kelas"}</p>
          </div>
        );
      },
    },
    { key: "class", header: "Kelas", render: (row) => classMap.get(row.class_id)?.name ?? "—" },
    { key: "date", header: "Mulai", render: (row) => <span className="num">{formatDate(row.starts_at)}</span> },
    { key: "duration", header: "Durasi", render: (row) => `${row.duration_minutes} menit` },
    {
      key: "state",
      header: "Status",
      render: (row) => (
        <Badge tone={row.results_released_at ? "info" : statusTone(row.state)}>
          {row.results_released_at ? "Hasil dirilis" : statusLabel(row.state)}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <Button size="sm" variant="secondary" onClick={() => setDetail(row)}>
          Detail
        </Button>
      ),
    },
  ];

  return (
    <>
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="text-h3 font-semibold">Ujian kelas</h2>
            <p className="mt-1 text-label text-muted">Jadwalkan dari modul yang sudah diterbitkan, lalu terbitkan ujian.</p>
          </div>
          <Button
            variant="primary"
            icon={<Plus className="size-4" aria-hidden />}
            onClick={openCreate}
            disabled={!periodId || assignments.length === 0 || groups.length === 0}
          >
            Ujian baru
          </Button>
        </div>
        <div className="p-5">
          {assignments.length === 0 ? (
            <div className="mb-4">
              <InlineAlert
                tone="warning"
                title="Butuh penugasan mengajar"
                action={
                  <Link href="/katalog?tab=penugasan" className="text-label font-semibold text-accent hover:underline">
                    Atur penugasan
                  </Link>
                }
              >
                Buat penugasan mengajar pada semester ini agar ujian bisa ditautkan ke mapel dan kelas.
              </InlineAlert>
            </div>
          ) : null}
          {groups.length === 0 ? (
            <div className="mb-4">
              <InlineAlert
                tone="info"
                title="Belum ada kelompok koordinasi"
                action={<Link href="/ujian?tab=modul" className="text-label font-semibold text-accent hover:underline">Buat kelompok</Link>}
              >
                Kelompok koordinasi menghubungkan guru, mata pelajaran, dan tingkat untuk bank soal.
              </InlineAlert>
            </div>
          ) : null}
          {query.error ? (
            <ErrorState message={query.error} onRetry={query.refetch} compact />
          ) : (
            <DataTable
              columns={columns}
              rows={examRows}
              rowKey={(row) => row.id}
              loading={query.loading}
              empty={
                <EmptyState
                  icon={ClipboardList}
                  title="Belum ada ujian semester ini"
                  description="Ujian dibuat dari versi modul yang terbit. Susun modul dan bank soal lebih dulu."
                  compact
                  action={
                    <Link href="/ujian?tab=modul" className="text-sm font-semibold text-accent hover:underline">
                      Susun modul
                    </Link>
                  }
                />
              }
            />
          )}
        </div>
      </section>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Ujian baru"
        description="Peserta mengikuti kelas pada penugasan yang dipilih saat ujian diterbitkan."
        size="lg"
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
            <Button variant="primary" type="submit" form="exam-create-form" loading={pending}>Buat ujian</Button>
          </>
        }
      >
        <form id="exam-create-form" onSubmit={create} className="space-y-4">
          {error ? <InlineAlert tone="danger">{error}</InlineAlert> : null}
          <Field label="Penugasan" htmlFor="exam-assignment" required error={form.fields.assignment_id}>
            <Select id="exam-assignment" required value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)}>
              <option value="">Pilih mapel dan kelas</option>
              {assignments.map((row) => (
                <option key={row.id} value={row.id}>
                  {subjectMap.get(row.subject_id)?.name ?? "Mapel"} · {classMap.get(row.class_id)?.name ?? "Kelas"}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid gap-3 rounded-panel border bg-surface-2/40 p-3 sm:grid-cols-3">
            <Field label="Kelompok" htmlFor="exam-group" required>
              <Select
                id="exam-group"
                required
                value={groupId}
                onChange={(e) => {
                  setGroupId(e.target.value);
                  setModuleId("");
                  setVersionId("");
                }}
              >
                <option value="">Pilih</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {subjectMap.get(group.subject_id)?.name ?? "Mapel"} · {group.grade_level}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Modul" htmlFor="exam-module" required>
              <Select
                id="exam-module"
                required
                value={moduleId}
                onChange={(e) => {
                  setModuleId(e.target.value);
                  setVersionId("");
                }}
                disabled={!groupId}
              >
                <option value="">{modulesQuery.loading ? "Memuat…" : "Pilih"}</option>
                {(modulesQuery.data ?? []).map((module) => (
                  <option key={module.id} value={module.id}>{module.title}</option>
                ))}
              </Select>
            </Field>
            <Field label="Versi terbit" htmlFor="exam-version" required>
              <Select
                id="exam-version"
                required
                value={versionId}
                onChange={(e) => setVersionId(e.target.value)}
                disabled={!moduleId}
              >
                <option value="">{versionsQuery.loading ? "Memuat…" : "Pilih"}</option>
                {(versionsQuery.data ?? []).map((version) => (
                  <option key={version.id} value={version.id}>
                    Versi {version.version} · {version.snapshot?.total_points ?? 0} poin
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {groupId && !modulesQuery.loading && (modulesQuery.data?.length ?? 0) === 0 ? (
            <p className="text-meta text-warning">Belum ada modul pada kelompok ini. Buat modul lalu terbitkan.</p>
          ) : null}
          {moduleId && !versionsQuery.loading && (versionsQuery.data?.length ?? 0) === 0 ? (
            <p className="text-meta text-warning">Modul belum diterbitkan. Terbitkan modul lebih dulu.</p>
          ) : null}

          <FormRow>
            <Field label="Mulai" htmlFor="exam-starts" required>
              <Input id="exam-starts" type="datetime-local" required value={windowValue.start} onChange={(e) => setWindowValue((current) => ({ ...current, start: e.target.value }))} />
            </Field>
            <Field label="Selesai" htmlFor="exam-ends" required>
              <Input id="exam-ends" type="datetime-local" required value={windowValue.end} onChange={(e) => setWindowValue((current) => ({ ...current, end: e.target.value }))} />
            </Field>
          </FormRow>
          <div className="w-40">
            <Field label="Durasi (menit)" htmlFor="exam-duration" required>
              <Input id="exam-duration" type="number" min={1} max={600} required value={duration} onChange={(e) => setDuration(e.target.value)} />
            </Field>
          </div>
        </form>
      </Modal>

      {detail ? (
        <ExamDetail
          exam={detail}
          title={`${assignmentMap.get(detail.assignment_id) ? subjectMap.get(assignmentMap.get(detail.assignment_id)!.subject_id)?.name ?? "Ujian" : "Ujian"} · ${classMap.get(detail.class_id)?.name ?? "Kelas"}`}
          onClose={() => setDetail(null)}
          onChanged={() => query.refetch()}
          canManage
        />
      ) : null}
    </>
  );
}
