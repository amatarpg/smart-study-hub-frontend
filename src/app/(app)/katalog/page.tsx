"use client";

import { CalendarRange, Pencil, Plus, Trash2, Users } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useSession } from "@/components/shell/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FormRow, Input, Select } from "@/components/ui/field";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { PageHeader, TabNav } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineAlert } from "@/components/ui/states";
import { DataTable, type Column } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { formatDateRange, statusLabel, statusTone } from "@/lib/format";
import { useFormErrors } from "@/lib/forms";
import { useApi } from "@/lib/hooks";
import type {
  Assignment,
  ClassRoom,
  Offering,
  Period,
  Program,
  Subject,
  Teacher,
  Year,
} from "@/lib/types";

const TABS = [
  { key: "tahun", label: "Tahun ajaran" },
  { key: "semester", label: "Semester" },
  { key: "mapel", label: "Mata pelajaran" },
  { key: "kelas", label: "Kelas" },
  { key: "program", label: "Program keahlian" },
  { key: "rombel", label: "Rombel" },
  { key: "penugasan", label: "Penugasan" },
];

export default function KatalogPage() {
  const { session } = useSession();
  const params = useSearchParams();
  const tab = params.get("tab") ?? "tahun";
  if (!session) return <PageSkeleton />;
  const canWrite = session.school.role === "admin";

  if (session.school.role === "student") {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Katalog akademik"
          title="Katalog hanya untuk guru dan admin"
          description="Akun siswa tidak membuka data induk sekolah. Lihat kelas dan jadwal ujian Anda di Ringkasan."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Katalog akademik · ${session.school.name}`}
        title="Data induk sekolah"
        description="Tahun ajaran, semester, mata pelajaran, kelas, dan rombel yang dipakai seluruh modul. Perubahan di sini langsung terlihat di penugasan dan ujian."
      />
      <TabNav items={TABS.map((item) => ({ ...item, href: `/katalog?tab=${item.key}` }))} active={tab} />
      {tab === "tahun" && <YearTab canWrite={canWrite} />}
      {tab === "semester" && <PeriodTab canWrite={canWrite} />}
      {tab === "mapel" && <SubjectTab canWrite={canWrite} />}
      {tab === "kelas" && <ClassTab canWrite={canWrite} />}
      {tab === "program" && <ProgramTab canWrite={canWrite} smk={session.capabilities.expertise_programs} />}
      {tab === "rombel" && <OfferingTab canWrite={canWrite} />}
      {tab === "penugasan" && <AssignmentTab canWrite={canWrite} />}
    </div>
  );
}

function ListSection({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
        <div>
          <h2 className="text-h3 font-semibold">{title}</h2>
          <p className="mt-1 text-label text-muted">{description}</p>
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function YearTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast();
  const query = useApi<Year[]>("academic-years?limit=100");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Year | null>(null);
  const [yearStart, setYearStart] = useState("");
  const [description, setDescription] = useState("");
  const [confirm, setConfirm] = useState<Year | null>(null);
  const [pending, setPending] = useState(false);
  const form = useFormErrors();

  function create() {
    setEditing(null);
    setYearStart(String(new Date().getFullYear()));
    setDescription("");
    form.reset();
    setOpen(true);
  }

  function edit(year: Year) {
    setEditing(year);
    setYearStart(String(year.year_start));
    setDescription(year.description ?? "");
    form.reset();
    setOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    form.reset();
    setPending(true);
    try {
      const body = { year_start: Number(yearStart), description: description.trim() || null };
      if (editing) {
        await api(`academic-years/${editing.id}`, {
          method: "PUT",
          body: { expected_revision: editing.revision, ...body },
        });
      } else {
        await api("academic-years", { method: "POST", body });
      }
      toast.success(editing ? "Tahun ajaran diperbarui" : "Tahun ajaran dibuat");
      setOpen(false);
      query.refetch();
    } catch (cause) {
      form.capture(cause);
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    if (!confirm) return;
    setPending(true);
    try {
      await api(`academic-years/${confirm.id}?expected_revision=${confirm.revision}`, { method: "DELETE" });
      toast.success("Tahun ajaran dihapus");
      setConfirm(null);
      query.refetch();
    } catch (cause) {
      toast.error("Tidak dapat menghapus", cause instanceof Error ? cause.message : undefined);
    } finally {
      setPending(false);
    }
  }

  const columns: Column<Year>[] = [
    {
      key: "label",
      header: "Tahun ajaran",
      primary: true,
      render: (row) => <span className="num font-semibold">{row.year_start}/{row.year_start + 1}</span>,
    },
    { key: "description", header: "Keterangan", render: (row) => row.description || "—" },
    {
      key: "actions",
      header: "",
      hideOnCard: !canWrite,
      align: "right",
      render: (row) =>
        canWrite ? (
          <div className="flex justify-end gap-1">
            <Button size="icon" variant="ghost" aria-label={`Ubah tahun ${row.year_start}`} onClick={() => edit(row)}>
              <Pencil className="size-3.5" aria-hidden />
            </Button>
            <Button size="icon" variant="ghost" aria-label={`Hapus tahun ${row.year_start}`} onClick={() => setConfirm(row)}>
              <Trash2 className="size-3.5 text-danger" aria-hidden />
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <>
      <ListSection
        title="Tahun ajaran"
        description="Induk semua semester. Hapus hanya jika belum dipakai."
        action={canWrite ? <Button variant="primary" icon={<Plus className="size-4" aria-hidden />} onClick={create}>Tahun baru</Button> : null}
      >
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
                title="Belum ada tahun ajaran"
                description="Mulai dengan membuat tahun ajaran, lalu buat semester di dalamnya."
                compact
                action={canWrite ? <Button size="sm" variant="primary" onClick={create}>Buat tahun ajaran</Button> : undefined}
              />
            }
          />
        )}
      </ListSection>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Ubah tahun ajaran" : "Tahun ajaran baru"}
        description="Tahun ajaran menaungi semester ganjil dan genap."
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
            <Button variant="primary" type="submit" form="year-form" loading={pending}>Simpan</Button>
          </>
        }
      >
        <form id="year-form" onSubmit={save} className="space-y-4">
          {form.message ? <InlineAlert tone="danger">{form.message}</InlineAlert> : null}
          <Field label="Tahun mulai" htmlFor="year-start" required hint="Contoh: 2026 untuk tahun ajaran 2026/2027." error={form.fields.year_start}>
            <Input id="year-start" type="number" min={2000} max={2100} required value={yearStart} onChange={(e) => setYearStart(e.target.value)} />
          </Field>
          <Field label="Keterangan" htmlFor="year-description" error={form.fields.description}>
            <Input id="year-description" maxLength={200} placeholder="Opsional" value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={() => void remove()}
        title="Hapus tahun ajaran?"
        description={`Tahun ${confirm?.year_start ?? ""}/${(confirm?.year_start ?? 0) + 1} dihapus permanen bila belum dipakai.`}
        confirmLabel="Hapus"
        tone="danger"
        pending={pending}
      />
    </>
  );
}

function PeriodTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast();
  const periods = useApi<Period[]>("academic-periods?limit=100");
  const years = useApi<Year[]>("academic-years?limit=100");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Period | null>(null);
  const [yearStart, setYearStart] = useState("");
  const [semester, setSemester] = useState("1");
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [closing, setClosing] = useState<Period | null>(null);
  const [confirm, setConfirm] = useState<Period | null>(null);
  const [pending, setPending] = useState(false);
  const form = useFormErrors();
  const yearMap = new Map((years.data ?? []).map((row) => [row.year_start, row]));

  function create() {
    setEditing(null);
    setYearStart(String((years.data ?? [])[0]?.year_start ?? new Date().getFullYear()));
    setSemester("1");
    setStartsOn("");
    setEndsOn("");
    form.reset();
    setOpen(true);
  }

  function edit(period: Period) {
    setEditing(period);
    setYearStart(String(period.year_start));
    setSemester(String(period.semester));
    setStartsOn(period.starts_on);
    setEndsOn(period.ends_on);
    form.reset();
    setOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    form.reset();
    setPending(true);
    try {
      const body = { year_start: Number(yearStart), semester: Number(semester), starts_on: startsOn, ends_on: endsOn };
      if (editing) {
        await api(`academic-periods/${editing.id}`, {
          method: "PUT",
          body: { expected_revision: editing.revision, ...body },
        });
      } else {
        await api("academic-periods", { method: "POST", body });
      }
      toast.success(editing ? "Semester diperbarui" : "Semester dibuat");
      setOpen(false);
      periods.refetch();
    } catch (cause) {
      form.capture(cause);
    } finally {
      setPending(false);
    }
  }

  async function close() {
    if (!closing) return;
    setPending(true);
    try {
      await api(`academic-periods/${closing.id}/close`, { method: "POST" });
      toast.success("Semester ditutup", "Ujian dan penempatan baru tidak dapat dibuat pada semester ini.");
      setClosing(null);
      periods.refetch();
    } catch (cause) {
      toast.error("Semester gagal ditutup", cause instanceof Error ? cause.message : undefined);
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    if (!confirm) return;
    setPending(true);
    try {
      await api(`academic-periods/${confirm.id}?expected_revision=${confirm.revision}`, { method: "DELETE" });
      toast.success("Semester dihapus");
      setConfirm(null);
      periods.refetch();
    } catch (cause) {
      toast.error("Tidak dapat menghapus", cause instanceof Error ? cause.message : undefined);
    } finally {
      setPending(false);
    }
  }

  const columns: Column<Period>[] = [
    {
      key: "label",
      header: "Semester",
      primary: true,
      render: (row) => (
        <span className="font-semibold">
          Semester {row.semester} · {yearMap.get(row.year_start)?.label ?? `${row.year_start}/${row.year_start + 1}`}
        </span>
      ),
    },
    { key: "range", header: "Rentang", render: (row) => <span className="num">{formatDateRange(row.starts_on, row.ends_on)}</span> },
    {
      key: "status",
      header: "Status",
      render: (row) => <Badge tone={row.status === "open" ? "success" : statusTone(row.status)}>{row.status === "open" ? "Dibuka" : statusLabel(row.status)}</Badge>,
    },
    {
      key: "actions",
      header: "",
      hideOnCard: !canWrite,
      align: "right",
      render: (row) =>
        canWrite ? (
          <div className="flex justify-end gap-1">
            {row.status === "open" ? (
              <Button size="sm" variant="secondary" onClick={() => setClosing(row)}>Tutup</Button>
            ) : null}
            <Button size="icon" variant="ghost" aria-label={`Ubah semester ${row.semester}`} onClick={() => edit(row)}>
              <Pencil className="size-3.5" aria-hidden />
            </Button>
            <Button size="icon" variant="ghost" aria-label="Hapus semester" onClick={() => setConfirm(row)}>
              <Trash2 className="size-3.5 text-danger" aria-hidden />
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <>
      <ListSection
        title="Semester"
        description="Hanya satu semester yang sebaiknya dibuka pada satu waktu."
        action={canWrite ? <Button variant="primary" icon={<Plus className="size-4" aria-hidden />} onClick={create} disabled={(years.data?.length ?? 0) === 0}>Semester baru</Button> : null}
      >
        {(years.data?.length ?? 0) === 0 && canWrite ? (
          <div className="mb-4">
            <InlineAlert tone="warning" title="Buat tahun ajaran dulu">
              Semester membutuhkan tahun ajaran sebagai induk. Buka tab Tahun ajaran.
            </InlineAlert>
          </div>
        ) : null}
        {periods.error ? (
          <ErrorState message={periods.error} onRetry={periods.refetch} compact />
        ) : (
          <DataTable
            columns={columns}
            rows={periods.data ?? []}
            rowKey={(row) => row.id}
            loading={periods.loading}
            empty={<EmptyState title="Belum ada semester" description="Buat semester ganjil atau genap setelah tahun ajaran tersedia." compact />}
          />
        )}
      </ListSection>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Ubah semester" : "Semester baru"}
        description="Rentang tanggal dipakai untuk membatasi ujian dan penempatan siswa."
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
            <Button variant="primary" type="submit" form="period-form" loading={pending}>Simpan</Button>
          </>
        }
      >
        <form id="period-form" onSubmit={save} className="space-y-4">
          {form.message ? <InlineAlert tone="danger">{form.message}</InlineAlert> : null}
          <FormRow>
            <Field label="Tahun ajaran" htmlFor="period-year" required error={form.fields.year_start}>
              <Select id="period-year" required value={yearStart} onChange={(e) => setYearStart(e.target.value)} disabled={Boolean(editing)}>
                {(years.data ?? []).map((year) => (
                  <option key={year.id} value={year.year_start}>{year.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Semester" htmlFor="period-semester" required>
              <Select id="period-semester" value={semester} onChange={(e) => setSemester(e.target.value)} disabled={Boolean(editing)}>
                <option value="1">Semester 1 (ganjil)</option>
                <option value="2">Semester 2 (genap)</option>
              </Select>
            </Field>
          </FormRow>
          <FormRow>
            <Field label="Mulai" htmlFor="period-start" required error={form.fields.starts_on}>
              <Input id="period-start" type="date" required value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
            </Field>
            <Field label="Selesai" htmlFor="period-end" required error={form.fields.ends_on}>
              <Input id="period-end" type="date" required value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
            </Field>
          </FormRow>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(closing)}
        onClose={() => setClosing(null)}
        onConfirm={() => void close()}
        title="Tutup semester?"
        description="Setelah ditutup, ujian dan penempatan baru tidak bisa dibuat. Data lama tetap tersimpan."
        confirmLabel="Tutup semester"
        pending={pending}
      />
      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={() => void remove()}
        title="Hapus semester?"
        description="Semester hanya bisa dihapus bila belum memiliki rombel atau penempatan siswa."
        confirmLabel="Hapus"
        tone="danger"
        pending={pending}
      />
    </>
  );
}

function SubjectTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast();
  const query = useApi<Subject[]>("subjects?limit=100");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [confirm, setConfirm] = useState<Subject | null>(null);
  const [pending, setPending] = useState(false);
  const form = useFormErrors();

  function create() {
    setEditing(null);
    setCode("");
    setName("");
    setDescription("");
    form.reset();
    setOpen(true);
  }

  function edit(subject: Subject) {
    setEditing(subject);
    setCode(subject.code);
    setName(subject.name);
    setDescription(subject.description ?? "");
    form.reset();
    setOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    form.reset();
    setPending(true);
    try {
      const body = { code: code.trim().toUpperCase(), name: name.trim(), description: description.trim() || null };
      if (editing) await api(`subjects/${editing.id}`, { method: "PUT", body });
      else await api("subjects", { method: "POST", body });
      toast.success(editing ? "Mata pelajaran diperbarui" : "Mata pelajaran ditambahkan");
      setOpen(false);
      query.refetch();
    } catch (cause) {
      form.capture(cause);
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    if (!confirm) return;
    setPending(true);
    try {
      await api(`subjects/${confirm.id}`, { method: "DELETE" });
      toast.success("Mata pelajaran dihapus");
      setConfirm(null);
      query.refetch();
    } catch (cause) {
      toast.error("Tidak dapat menghapus", cause instanceof Error ? cause.message : undefined);
    } finally {
      setPending(false);
    }
  }

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (query.data ?? []).filter((row) => !term || row.name.toLowerCase().includes(term) || row.code.toLowerCase().includes(term));
  }, [query.data, search]);

  const columns: Column<Subject>[] = [
    { key: "name", header: "Mata pelajaran", primary: true, render: (row) => <span className="font-semibold">{row.name}</span> },
    { key: "code", header: "Kode", render: (row) => <span className="num text-muted">{row.code}</span> },
    { key: "description", header: "Keterangan", render: (row) => row.description || "—" },
    {
      key: "actions",
      header: "",
      hideOnCard: !canWrite,
      align: "right",
      render: (row) =>
        canWrite ? (
          <div className="flex justify-end gap-1">
            <Button size="icon" variant="ghost" aria-label={`Ubah ${row.name}`} onClick={() => edit(row)}>
              <Pencil className="size-3.5" aria-hidden />
            </Button>
            <Button size="icon" variant="ghost" aria-label={`Hapus ${row.name}`} onClick={() => setConfirm(row)}>
              <Trash2 className="size-3.5 text-danger" aria-hidden />
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <>
      <ListSection
        title="Mata pelajaran"
        description="Kode dipakai pada modul soal dan penugasan mengajar."
        action={canWrite ? <Button variant="primary" icon={<Plus className="size-4" aria-hidden />} onClick={create}>Mata pelajaran</Button> : null}
      >
        <div className="mb-3 max-w-xs">
          <SearchInput value={search} onChange={setSearch} label="Cari mata pelajaran" placeholder="Cari nama atau kode" />
        </div>
        {query.error ? (
          <ErrorState message={query.error} onRetry={query.refetch} compact />
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            loading={query.loading}
            empty={
              <EmptyState
                title={search ? "Tidak ada yang cocok" : "Belum ada mata pelajaran"}
                description={search ? "Coba kata kunci lain." : "Tambahkan mapel seperti Matematika atau Bahasa Indonesia untuk memulai."}
                compact
                action={canWrite && !search ? <Button size="sm" variant="primary" onClick={create}>Tambah mapel</Button> : undefined}
              />
            }
          />
        )}
      </ListSection>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Ubah mata pelajaran" : "Mata pelajaran baru"}
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
            <Button variant="primary" type="submit" form="subject-form" loading={pending}>Simpan</Button>
          </>
        }
      >
        <form id="subject-form" onSubmit={save} className="space-y-4">
          {form.message ? <InlineAlert tone="danger">{form.message}</InlineAlert> : null}
          <FormRow>
            <Field label="Kode" htmlFor="subject-code" required hint="Contoh: MTK" error={form.fields.code}>
              <Input id="subject-code" required maxLength={20} value={code} onChange={(e) => setCode(e.target.value)} />
            </Field>
            <Field label="Nama" htmlFor="subject-name" required error={form.fields.name}>
              <Input id="subject-name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
          </FormRow>
          <Field label="Keterangan" htmlFor="subject-description" error={form.fields.description}>
            <Input id="subject-description" maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Opsional" />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={() => void remove()}
        title="Hapus mata pelajaran?"
        description={`${confirm?.name ?? "Mapel"} dihapus permanen bila belum dipakai penugasan atau soal.`}
        confirmLabel="Hapus"
        tone="danger"
        pending={pending}
      />
    </>
  );
}

function ClassTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast();
  const { session } = useSession();
  const query = useApi<ClassRoom[]>("classes?limit=100");
  const programs = useApi<Program[]>(session?.capabilities.expertise_programs ? "expertise-programs?limit=100" : null);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ClassRoom | null>(null);
  const [name, setName] = useState("");
  const [grade, setGrade] = useState("10");
  const [programId, setProgramId] = useState("");
  const [confirm, setConfirm] = useState<ClassRoom | null>(null);
  const [pending, setPending] = useState(false);
  const form = useFormErrors();
  const gradeLevels = session?.capabilities.grade_levels ?? [10, 11, 12];

  function create() {
    setEditing(null);
    setName("");
    setGrade(String(gradeLevels[0] ?? 10));
    setProgramId("");
    form.reset();
    setOpen(true);
  }

  function edit(row: ClassRoom) {
    setEditing(row);
    setName(row.name);
    setGrade(String(row.grade_level));
    setProgramId(row.program_id ?? "");
    form.reset();
    setOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    form.reset();
    setPending(true);
    try {
      const body = { name: name.trim(), grade_level: Number(grade), program_id: programId || null };
      if (editing) {
        await api(`classes/${editing.id}`, { method: "PUT", body: { expected_revision: editing.revision, ...body } });
      } else {
        await api("classes", { method: "POST", body });
      }
      toast.success(editing ? "Kelas diperbarui" : "Kelas dibuat");
      setOpen(false);
      query.refetch();
    } catch (cause) {
      form.capture(cause);
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    if (!confirm) return;
    setPending(true);
    try {
      await api(`classes/${confirm.id}?expected_revision=${confirm.revision}`, { method: "DELETE" });
      toast.success("Kelas dihapus");
      setConfirm(null);
      query.refetch();
    } catch (cause) {
      toast.error("Tidak dapat menghapus", cause instanceof Error ? cause.message : undefined);
    } finally {
      setPending(false);
    }
  }

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (query.data ?? []).filter((row) => !term || row.name.toLowerCase().includes(term));
  }, [query.data, search]);

  const programMap = new Map((programs.data ?? []).map((row) => [row.id, row]));

  const columns: Column<ClassRoom>[] = [
    { key: "name", header: "Kelas", primary: true, render: (row) => <span className="font-semibold">{row.name}</span> },
    { key: "grade", header: "Tingkat", render: (row) => `Kelas ${row.grade_level}` },
    { key: "program", header: "Program", render: (row) => (row.program_id ? programMap.get(row.program_id)?.name ?? "—" : "Umum") },
    {
      key: "actions",
      header: "",
      hideOnCard: !canWrite,
      align: "right",
      render: (row) =>
        canWrite ? (
          <div className="flex justify-end gap-1">
            <Button size="icon" variant="ghost" aria-label={`Ubah ${row.name}`} onClick={() => edit(row)}>
              <Pencil className="size-3.5" aria-hidden />
            </Button>
            <Button size="icon" variant="ghost" aria-label={`Hapus ${row.name}`} onClick={() => setConfirm(row)}>
              <Trash2 className="size-3.5 text-danger" aria-hidden />
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <>
      <ListSection
        title="Kelas"
        description="Nama kelas dipakai di rombel dan daftar peserta ujian."
        action={canWrite ? <Button variant="primary" icon={<Plus className="size-4" aria-hidden />} onClick={create}>Kelas baru</Button> : null}
      >
        <div className="mb-3 max-w-xs">
          <SearchInput value={search} onChange={setSearch} label="Cari kelas" placeholder="Cari nama kelas" />
        </div>
        {query.error ? (
          <ErrorState message={query.error} onRetry={query.refetch} compact />
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            loading={query.loading}
            empty={<EmptyState title="Belum ada kelas" description="Buat kelas seperti 10A atau 11 IPA 1 sebelum menyusun rombel." compact />}
          />
        )}
      </ListSection>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Ubah kelas" : "Kelas baru"}
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
            <Button variant="primary" type="submit" form="class-form" loading={pending}>Simpan</Button>
          </>
        }
      >
        <form id="class-form" onSubmit={save} className="space-y-4">
          {form.message ? <InlineAlert tone="danger">{form.message}</InlineAlert> : null}
          <FormRow>
            <Field label="Nama kelas" htmlFor="class-name" required error={form.fields.name}>
              <Input id="class-name" required maxLength={60} placeholder="10A" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Tingkat" htmlFor="class-grade" required error={form.fields.grade_level}>
              <Select id="class-grade" value={grade} onChange={(e) => setGrade(e.target.value)}>
                {gradeLevels.map((level) => (
                  <option key={level} value={level}>Kelas {level}</option>
                ))}
              </Select>
            </Field>
          </FormRow>
          {session?.capabilities.expertise_programs ? (
            <Field label="Program keahlian" htmlFor="class-program" error={form.fields.program_id}>
              <Select id="class-program" value={programId} onChange={(e) => setProgramId(e.target.value)}>
                <option value="">Umum</option>
                {(programs.data ?? []).map((program) => (
                  <option key={program.id} value={program.id}>{program.name}</option>
                ))}
              </Select>
            </Field>
          ) : null}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={() => void remove()}
        title="Hapus kelas?"
        description={`${confirm?.name ?? "Kelas"} hanya bisa dihapus bila belum dipakai rombel.`}
        confirmLabel="Hapus"
        tone="danger"
        pending={pending}
      />
    </>
  );
}

function ProgramTab({ canWrite, smk }: { canWrite: boolean; smk: boolean }) {
  const query = useApi<Program[]>(smk ? "expertise-programs?limit=100" : null);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Program | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [confirm, setConfirm] = useState<Program | null>(null);
  const [pending, setPending] = useState(false);
  const form = useFormErrors();

  if (!smk) {
    return (
      <ListSection title="Program keahlian" description="Fitur ini hanya relevan untuk sekolah SMK.">
        <InlineAlert tone="info" title="Sekolah ini bukan SMK">
          SMA Demo SSHF tidak memiliki program keahlian. Kelas dibuat sebagai kelas umum, dan kolom program
          disembunyikan di seluruh aplikasi. Bila sekolah berubah jenjang menjadi SMK, fitur ini aktif otomatis.
        </InlineAlert>
      </ListSection>
    );
  }

  function edit(program: Program) {
    setEditing(program);
    setCode(program.code);
    setName(program.name);
    setDescription(program.description ?? "");
    form.reset();
    setOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    form.reset();
    setPending(true);
    try {
      const body = { code: code.trim().toUpperCase(), name: name.trim(), description: description.trim() || null };
      if (editing) {
        await api(`expertise-programs/${editing.id}`, { method: "PUT", body: { expected_revision: editing.revision, ...body } });
      } else {
        await api("expertise-programs", { method: "POST", body });
      }
      toast.success(editing ? "Program keahlian diperbarui" : "Program keahlian dibuat");
      setOpen(false);
      setEditing(null);
      setCode("");
      setName("");
      setDescription("");
      query.refetch();
    } catch (cause) {
      form.capture(cause);
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    if (!confirm) return;
    setPending(true);
    try {
      await api(`expertise-programs/${confirm.id}?expected_revision=${confirm.revision}`, { method: "DELETE" });
      toast.success("Program dihapus");
      setConfirm(null);
      query.refetch();
    } catch (cause) {
      toast.error("Tidak dapat menghapus", cause instanceof Error ? cause.message : undefined);
    } finally {
      setPending(false);
    }
  }

  const columns: Column<Program>[] = [
    { key: "name", header: "Program", primary: true, render: (row) => <span className="font-semibold">{row.name}</span> },
    { key: "code", header: "Kode", render: (row) => row.code },
    { key: "description", header: "Keterangan", render: (row) => row.description || "—" },
    {
      key: "actions",
      header: "",
      hideOnCard: !canWrite,
      align: "right",
      render: (row) =>
        canWrite ? (
          <div className="flex justify-end gap-1">
            <Button size="icon" variant="ghost" aria-label={`Ubah ${row.name}`} onClick={() => edit(row)}>
              <Pencil className="size-3.5" aria-hidden />
            </Button>
            <Button size="icon" variant="ghost" aria-label={`Hapus ${row.name}`} onClick={() => setConfirm(row)}>
              <Trash2 className="size-3.5 text-danger" aria-hidden />
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <>
      <ListSection
        title="Program keahlian"
        description="Dipakai untuk kelas SMK dan penjurusan."
        action={canWrite ? <Button variant="primary" icon={<Plus className="size-4" aria-hidden />} onClick={() => { form.reset(); setOpen(true); }}>Program baru</Button> : null}
      >
        {query.error ? <ErrorState message={query.error} onRetry={query.refetch} compact /> : (
          <DataTable columns={columns} rows={query.data ?? []} rowKey={(row) => row.id} loading={query.loading} empty={<EmptyState title="Belum ada program" description="Tambahkan program keahlian yang dibuka sekolah." compact />} />
        )}
      </ListSection>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Ubah program keahlian" : "Program keahlian baru"}
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
            <Button variant="primary" type="submit" form="program-form" loading={pending}>Simpan</Button>
          </>
        }
      >
        <form id="program-form" onSubmit={save} className="space-y-4">
          {form.message ? <InlineAlert tone="danger">{form.message}</InlineAlert> : null}
          <FormRow>
            <Field label="Kode" htmlFor="program-code" required error={form.fields.code}>
              <Input id="program-code" required maxLength={20} value={code} onChange={(e) => setCode(e.target.value)} disabled={Boolean(editing)} />
            </Field>
            <Field label="Nama" htmlFor="program-name" required error={form.fields.name}>
              <Input id="program-name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
          </FormRow>
          <Field label="Keterangan" htmlFor="program-description">
            <Input id="program-description" maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        </form>
      </Modal>
      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={() => void remove()}
        title="Hapus program?"
        description={`${confirm?.name ?? "Program"} hanya bisa dihapus bila belum dipakai kelas.`}
        confirmLabel="Hapus"
        tone="danger"
        pending={pending}
      />
    </>
  );
}

function OfferingTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast();
  const periods = useApi<Period[]>("academic-periods?limit=100");
  const [periodId, setPeriodId] = useState("");
  const activePeriod = periodId || periods.data?.find((row) => row.status === "open")?.id || periods.data?.[0]?.id || "";
  const offerings = useApi<Offering[]>(activePeriod ? `class-offerings?period_id=${activePeriod}&limit=100` : null);
  const classes = useApi<ClassRoom[]>("classes?limit=100");
  const teachers = useApi<Teacher[]>("teachers?limit=100");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Offering | null>(null);
  const [classId, setClassId] = useState("");
  const [homeroom, setHomeroom] = useState("");
  const [room, setRoom] = useState("");
  const [confirm, setConfirm] = useState<Offering | null>(null);
  const [pending, setPending] = useState(false);
  const form = useFormErrors();

  const classMap = new Map((classes.data ?? []).map((row) => [row.id, row]));
  const teacherMap = new Map((teachers.data ?? []).map((row) => [row.user_id, row]));

  function create() {
    setEditing(null);
    setClassId("");
    setHomeroom("");
    setRoom("");
    form.reset();
    setOpen(true);
  }

  function edit(offering: Offering) {
    setEditing(offering);
    setClassId(offering.class_id);
    setHomeroom(offering.homeroom_teacher_id ?? "");
    setRoom(offering.room ?? "");
    form.reset();
    setOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    form.reset();
    setPending(true);
    try {
      const body = { homeroom_teacher_id: homeroom || null, room: room.trim() || null };
      if (editing) {
        await api(`class-offerings/${editing.id}`, {
          method: "PUT",
          body: { expected_revision: editing.revision, ...body },
        });
      } else {
        await api("class-offerings", {
          method: "POST",
          body: { period_id: activePeriod, class_id: classId, ...body },
        });
      }
      toast.success(editing ? "Rombel diperbarui" : "Rombel disimpan");
      setOpen(false);
      offerings.refetch();
    } catch (cause) {
      form.capture(cause);
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    if (!confirm) return;
    setPending(true);
    try {
      await api(`class-offerings/${confirm.id}?expected_revision=${confirm.revision}`, { method: "DELETE" });
      toast.success("Rombel dihapus");
      setConfirm(null);
      offerings.refetch();
    } catch (cause) {
      toast.error("Tidak dapat menghapus", cause instanceof Error ? cause.message : undefined);
    } finally {
      setPending(false);
    }
  }

  const columns: Column<Offering>[] = [
    { key: "class", header: "Kelas", primary: true, render: (row) => <span className="font-semibold">{classMap.get(row.class_id)?.name ?? "Kelas"}</span> },
    { key: "homeroom", header: "Wali kelas", render: (row) => (row.homeroom_teacher_id ? teacherMap.get(row.homeroom_teacher_id)?.member.full_name ?? "—" : "Belum ditunjuk") },
    { key: "room", header: "Ruang", render: (row) => row.room || "—" },
    {
      key: "actions",
      header: "",
      hideOnCard: !canWrite,
      align: "right",
      render: (row) =>
        canWrite ? (
          <div className="flex justify-end gap-1">
            <Button size="icon" variant="ghost" aria-label="Ubah rombel" onClick={() => edit(row)}>
              <Pencil className="size-3.5" aria-hidden />
            </Button>
            <Button size="icon" variant="ghost" aria-label="Hapus rombel" onClick={() => setConfirm(row)}>
              <Trash2 className="size-3.5 text-danger" aria-hidden />
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <>
      <ListSection
        title="Rombel semester"
        description="Pasangkan kelas dengan wali kelas dan ruang untuk semester yang dipilih."
        action={
          canWrite ? (
            <Button variant="primary" icon={<Plus className="size-4" aria-hidden />} onClick={create} disabled={!activePeriod || (classes.data?.length ?? 0) === 0}>
              Rombel baru
            </Button>
          ) : null
        }
      >
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="w-full max-w-xs">
            <Select aria-label="Pilih semester" value={activePeriod} onChange={(e) => setPeriodId(e.target.value)}>
              {(periods.data ?? []).map((period) => (
                <option key={period.id} value={period.id}>
                  Semester {period.semester} · {period.year_start}/{period.year_start + 1}
                </option>
              ))}
            </Select>
          </div>
          {!activePeriod ? <span className="text-meta text-muted">Buat semester terlebih dahulu.</span> : null}
        </div>
        {offerings.error ? <ErrorState message={offerings.error} onRetry={offerings.refetch} compact /> : (
          <DataTable
            columns={columns}
            rows={offerings.data ?? []}
            rowKey={(row) => row.id}
            loading={offerings.loading}
            empty={<EmptyState title="Belum ada rombel" description="Rombel membuat kelas siap menerima siswa dan ujian pada semester ini." compact />}
          />
        )}
      </ListSection>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Ubah rombel" : "Rombel baru"}
        description="Satu kelas hanya boleh punya satu rombel per semester."
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
            <Button variant="primary" type="submit" form="offering-form" loading={pending}>Simpan</Button>
          </>
        }
      >
        <form id="offering-form" onSubmit={save} className="space-y-4">
          {form.message ? <InlineAlert tone="danger">{form.message}</InlineAlert> : null}
          <Field label="Kelas" htmlFor="offering-class" required error={form.fields.class_id}>
            <Select id="offering-class" required value={classId} onChange={(e) => setClassId(e.target.value)} disabled={Boolean(editing)}>
              <option value="">Pilih kelas</option>
              {(classes.data ?? []).map((row) => (
                <option key={row.id} value={row.id}>{row.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Wali kelas" htmlFor="offering-homeroom" hint="Opsional, bisa diubah kemudian." error={form.fields.homeroom_teacher_id}>
            <Select id="offering-homeroom" value={homeroom} onChange={(e) => setHomeroom(e.target.value)}>
              <option value="">Belum ditunjuk</option>
              {(teachers.data ?? []).map((row) => (
                <option key={row.user_id} value={row.user_id}>{row.member.full_name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Ruang" htmlFor="offering-room" error={form.fields.room}>
            <Input id="offering-room" maxLength={60} placeholder="Ruang 12" value={room} onChange={(e) => setRoom(e.target.value)} />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={() => void remove()}
        title="Hapus rombel?"
        description="Rombel hanya bisa dihapus bila belum ada siswa ditempatkan di dalamnya."
        confirmLabel="Hapus"
        tone="danger"
        pending={pending}
      />
    </>
  );
}

function AssignmentTab({ canWrite }: { canWrite: boolean }) {
  const toast = useToast();
  const periods = useApi<Period[]>("academic-periods?limit=100");
  const [periodId, setPeriodId] = useState("");
  const activePeriod = periodId || periods.data?.find((row) => row.status === "open")?.id || periods.data?.[0]?.id || "";
  const assignments = useApi<Assignment[]>(activePeriod ? `teaching-assignments?period_id=${activePeriod}&limit=100` : null);
  const classes = useApi<ClassRoom[]>("classes?limit=100");
  const subjects = useApi<Subject[]>("subjects?limit=100");
  const teachers = useApi<Teacher[]>("teachers?limit=100");
  const [open, setOpen] = useState(false);
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [pending, setPending] = useState(false);
  const form = useFormErrors();

  const classMap = new Map((classes.data ?? []).map((row) => [row.id, row]));
  const subjectMap = new Map((subjects.data ?? []).map((row) => [row.id, row]));
  const teacherMap = new Map((teachers.data ?? []).map((row) => [row.user_id, row]));

  function create() {
    setClassId("");
    setSubjectId("");
    setTeacherId("");
    form.reset();
    setOpen(true);
  }

  async function toggle(row: Assignment) {
    setPending(true);
    try {
      await api(`teaching-assignments/${row.id}/status`, {
        method: "PUT",
        body: { is_active: !row.is_active, reason: row.is_active ? "Dinonaktifkan dari halaman katalog" : "Diaktifkan kembali" },
      });
      toast.success(row.is_active ? "Penugasan dinonaktifkan" : "Penugasan diaktifkan");
      assignments.refetch();
    } catch (cause) {
      toast.error("Tidak dapat mengubah status", cause instanceof Error ? cause.message : undefined);
    } finally {
      setPending(false);
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    form.reset();
    setPending(true);
    try {
      await api("teaching-assignments", {
        method: "POST",
        body: { period_id: activePeriod, class_id: classId, subject_id: subjectId, teacher_id: teacherId },
      });
      toast.success("Penugasan mengajar dibuat");
      setOpen(false);
      assignments.refetch();
    } catch (cause) {
      form.capture(cause);
    } finally {
      setPending(false);
    }
  }

  const columns: Column<Assignment>[] = [
    { key: "subject", header: "Mata pelajaran", primary: true, render: (row) => <span className="font-semibold">{subjectMap.get(row.subject_id)?.name ?? "Mapel"}</span> },
    { key: "class", header: "Kelas", render: (row) => classMap.get(row.class_id)?.name ?? "Kelas" },
    { key: "teacher", header: "Guru", render: (row) => teacherMap.get(row.teacher_id)?.member.full_name ?? "—" },
    {
      key: "status",
      header: "Status",
      render: (row) => <Badge tone={row.is_active ? "success" : "neutral"}>{row.is_active ? "Aktif" : "Nonaktif"}</Badge>,
    },
    {
      key: "actions",
      header: "",
      align: "right" as const,
      render: (row) =>
        canWrite ? (
          <Button size="sm" variant="secondary" onClick={() => void toggle(row)}>
            {row.is_active ? "Nonaktifkan" : "Aktifkan"}
          </Button>
        ) : null,
    },
  ];

  return (
    <>
      <ListSection
        title="Penugasan mengajar"
        description="Menentukan guru pengampu tiap mapel dan kelas pada semester ini."
        action={
          canWrite ? (
            <Button
              variant="primary"
              icon={<Plus className="size-4" aria-hidden />}
              onClick={create}
              disabled={!activePeriod || (subjects.data?.length ?? 0) === 0 || (teachers.data?.length ?? 0) === 0}
            >
              Penugasan baru
            </Button>
          ) : null
        }
      >
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="w-full max-w-xs">
            <Select aria-label="Pilih semester" value={activePeriod} onChange={(e) => setPeriodId(e.target.value)}>
              {(periods.data ?? []).map((period) => (
                <option key={period.id} value={period.id}>
                  Semester {period.semester} · {period.year_start}/{period.year_start + 1}
                </option>
              ))}
            </Select>
          </div>
          {(subjects.data?.length ?? 0) === 0 ? (
            <span className="text-meta text-muted">Tambahkan mata pelajaran dulu.</span>
          ) : null}
          {(teachers.data?.length ?? 0) === 0 ? (
            <span className="text-meta text-muted">Daftarkan guru dulu.</span>
          ) : null}
        </div>
        {assignments.error ? <ErrorState message={assignments.error} onRetry={assignments.refetch} compact /> : (
          <DataTable
            columns={columns}
            rows={assignments.data ?? []}
            rowKey={(row) => row.id}
            loading={assignments.loading}
            empty={<EmptyState title="Belum ada penugasan" description="Setelah penugasan dibuat, guru bisa menyusun bank soal dan modul." compact />}
          />
        )}
      </ListSection>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Penugasan mengajar baru"
        description="Guru akan melihat kelas ini di ruang kerjanya."
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
            <Button variant="primary" type="submit" form="assignment-form" loading={pending}>Simpan</Button>
          </>
        }
      >
        <form id="assignment-form" onSubmit={save} className="space-y-4">
          {form.message ? <InlineAlert tone="danger">{form.message}</InlineAlert> : null}
          <Field label="Mata pelajaran" htmlFor="assignment-subject" required error={form.fields.subject_id}>
            <Select id="assignment-subject" required value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">Pilih mapel</option>
              {(subjects.data ?? []).map((row) => (
                <option key={row.id} value={row.id}>{row.name}</option>
              ))}
            </Select>
          </Field>
          <FormRow>
            <Field label="Kelas" htmlFor="assignment-class" required error={form.fields.class_id}>
              <Select id="assignment-class" required value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">Pilih kelas</option>
                {(classes.data ?? []).map((row) => (
                  <option key={row.id} value={row.id}>{row.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Guru" htmlFor="assignment-teacher" required error={form.fields.teacher_id}>
              <Select id="assignment-teacher" required value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
                <option value="">Pilih guru</option>
                {(teachers.data ?? []).map((row) => (
                  <option key={row.user_id} value={row.user_id}>{row.member.full_name}</option>
                ))}
              </Select>
            </Field>
          </FormRow>
        </form>
      </Modal>
    </>
  );
}
