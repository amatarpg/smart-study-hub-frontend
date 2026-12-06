"use client";

import { GraduationCap, Plus, ShieldCheck, UserRound, Users } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useSession } from "@/components/shell/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FormRow, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PageHeader, TabNav } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineAlert } from "@/components/ui/states";
import { DataTable, type Column } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { formatDate, statusLabel, statusTone } from "@/lib/format";
import { useFormErrors } from "@/lib/forms";
import { useApi } from "@/lib/hooks";
import type {
  ClassRoom,
  Enrollment,
  Period,
  SchoolAdmin,
  Student,
  Teacher,
} from "@/lib/types";

const TABS = [
  { key: "siswa", label: "Siswa" },
  { key: "guru", label: "Guru" },
  { key: "admin", label: "Admin sekolah" },
];

interface AccountValue {
  full_name: string;
  email: string;
  password: string;
  gender: string;
  birth_date: string;
  birth_place: string;
  phone_number: string;
  address: string;
}

const EMPTY_ACCOUNT: AccountValue = {
  full_name: "",
  email: "",
  password: "",
  gender: "",
  birth_date: "",
  birth_place: "",
  phone_number: "",
  address: "",
};

function accountBody(value: AccountValue) {
  return {
    full_name: value.full_name.trim(),
    email: value.email.trim().toLowerCase(),
    password: value.password,
    gender: value.gender || null,
    birth_date: value.birth_date || null,
    birth_place: value.birth_place.trim() || null,
    phone_number: value.phone_number.trim() || null,
    address: value.address.trim() || null,
  };
}

export default function DirektoriPage() {
  const { session } = useSession();
  const params = useSearchParams();
  const tab = params.get("tab") ?? "siswa";
  if (!session) return <PageSkeleton />;

  if (session.school.role !== "admin") {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Direktori sekolah"
          title="Direktori hanya untuk admin"
          description="Guru dan siswa tidak membuka data pribadi anggota sekolah lain."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Direktori sekolah · ${session.school.name}`}
        title="Orang-orang di sekolah"
        description="Satu sumber data untuk akun, profil, dan penempatan kelas. Menonaktifkan anggota tidak menghapus riwayat akademiknya."
      />
      <TabNav items={TABS.map((item) => ({ ...item, href: `/direktori?tab=${item.key}` }))} active={tab} />
      {tab === "siswa" && <StudentTab />}
      {tab === "guru" && <TeacherTab />}
      {tab === "admin" && <AdminTab />}
    </div>
  );
}

function AccountFields({
  value,
  onChange,
  form,
}: {
  value: AccountValue;
  onChange: (next: AccountValue) => void;
  form: ReturnType<typeof useFormErrors>;
}) {
  const set = (key: keyof AccountValue, next: string) => onChange({ ...value, [key]: next });
  return (
    <>
      <FormRow>
        <Field label="Nama lengkap" htmlFor="acc-name" required error={form.fields.full_name}>
          <Input id="acc-name" required maxLength={120} value={value.full_name} onChange={(e) => set("full_name", e.target.value)} />
        </Field>
        <Field label="Email" htmlFor="acc-email" required error={form.fields.email}>
          <Input id="acc-email" type="email" required autoComplete="off" value={value.email} onChange={(e) => set("email", e.target.value)} />
        </Field>
      </FormRow>
      <Field label="Kata sandi awal" htmlFor="acc-password" required hint="Minimal 8 karakter. Sampaikan ke pengguna lewat jalur aman." error={form.fields.password}>
        <Input id="acc-password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={value.password} onChange={(e) => set("password", e.target.value)} />
      </Field>
      <FormRow>
        <Field label="Jenis kelamin" htmlFor="acc-gender">
          <Select id="acc-gender" value={value.gender} onChange={(e) => set("gender", e.target.value)}>
            <option value="">Belum diisi</option>
            <option value="male">Laki-laki</option>
            <option value="female">Perempuan</option>
          </Select>
        </Field>
        <Field label="Tanggal lahir" htmlFor="acc-birth">
          <Input id="acc-birth" type="date" value={value.birth_date} onChange={(e) => set("birth_date", e.target.value)} />
        </Field>
      </FormRow>
      <FormRow>
        <Field label="Tempat lahir" htmlFor="acc-birthplace">
          <Input id="acc-birthplace" maxLength={120} value={value.birth_place} onChange={(e) => set("birth_place", e.target.value)} />
        </Field>
        <Field label="Nomor telepon" htmlFor="acc-phone">
          <Input id="acc-phone" inputMode="tel" maxLength={30} value={value.phone_number} onChange={(e) => set("phone_number", e.target.value)} />
        </Field>
      </FormRow>
      <Field label="Alamat" htmlFor="acc-address">
        <Textarea id="acc-address" maxLength={500} value={value.address} onChange={(e) => set("address", e.target.value)} />
      </Field>
    </>
  );
}

function StudentTab() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"active" | "inactive">("active");
  const query = useApi<Student[]>(`students?limit=100${statusFilter === "inactive" ? "&active=false" : ""}`);
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState<AccountValue>(EMPTY_ACCOUNT);
  const [studentNumber, setStudentNumber] = useState("");
  const [nisn, setNisn] = useState("");
  const [admittedOn, setAdmittedOn] = useState("");
  const [previousSchool, setPreviousSchool] = useState("");
  const [graduationGrade, setGraduationGrade] = useState("0");
  const [pending, setPending] = useState(false);
  const [detail, setDetail] = useState<Student | null>(null);
  const form = useFormErrors();

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (query.data ?? []).filter(
      (row) =>
        !term ||
        row.member.full_name.toLowerCase().includes(term) ||
        row.member.email.toLowerCase().includes(term) ||
        (row.student_number ?? "").toLowerCase().includes(term),
    );
  }, [query.data, search]);

  function create() {
    setAccount(EMPTY_ACCOUNT);
    setStudentNumber("");
    setNisn("");
    setAdmittedOn("");
    setPreviousSchool("");
    setGraduationGrade("0");
    form.reset();
    setOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    form.reset();
    setPending(true);
    try {
      await api("students/register", {
        method: "POST",
        body: {
          ...accountBody(account),
          student_number: studentNumber.trim() || null,
          nisn: nisn.trim() || null,
          admitted_on: admittedOn || null,
          previous_school: previousSchool.trim() || null,
          graduation_grade: Number(graduationGrade) || 0,
        },
      });
      toast.success("Siswa terdaftar", "Akun dan profil siswa sudah dibuat. Lanjutkan dengan penempatan kelas.");
      setOpen(false);
      query.refetch();
    } catch (cause) {
      form.capture(cause);
    } finally {
      setPending(false);
    }
  }

  const columns: Column<Student>[] = [
    {
      key: "name",
      header: "Nama",
      primary: true,
      render: (row) => (
        <div>
          <p className="font-semibold">{row.member.full_name}</p>
          <p className="text-meta text-muted">{row.member.email}</p>
        </div>
      ),
    },
    { key: "number", header: "Nomor induk", render: (row) => <span className="num">{row.student_number ?? "—"}</span> },
    { key: "nisn", header: "NISN", render: (row) => <span className="num">{row.nisn ?? "—"}</span> },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge tone={row.status === "active" ? "success" : statusTone(row.status)}>
          {statusLabel(row.status)}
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
            <h2 className="text-h3 font-semibold">Siswa</h2>
            <p className="mt-1 text-label text-muted">Akun siswa dan penempatan kelasnya.</p>
          </div>
          <Button variant="primary" icon={<Plus className="size-4" aria-hidden />} onClick={create}>
            Daftarkan siswa
          </Button>
        </div>
        <div className="p-5">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <div className="w-full max-w-xs">
              <SearchInput value={search} onChange={setSearch} label="Cari siswa" placeholder="Cari nama, email, atau nomor induk" />
            </div>
            <div className="w-44">
              <Select aria-label="Filter status siswa" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "active" | "inactive")}>
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </Select>
            </div>
          </div>
          {query.error ? <ErrorState message={query.error} onRetry={query.refetch} compact /> : (
            <DataTable
              columns={columns}
              rows={rows}
              rowKey={(row) => row.id}
              loading={query.loading}
              empty={
                <EmptyState
                  icon={GraduationCap}
                  title={search ? "Tidak ada siswa yang cocok" : "Belum ada siswa"}
                  description={search ? "Coba kata kunci lain." : "Daftarkan siswa, lalu tempatkan mereka ke kelas pada semester berjalan."}
                  compact
                  action={!search ? <Button size="sm" variant="primary" onClick={create}>Daftarkan siswa</Button> : undefined}
                />
              }
            />
          )}
        </div>
      </section>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Daftarkan siswa"
        description="Membuat akun login sekaligus profil siswa dalam satu langkah."
        size="lg"
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
            <Button variant="primary" type="submit" form="student-form" loading={pending}>Daftarkan</Button>
          </>
        }
      >
        <form id="student-form" onSubmit={save} className="space-y-4">
          {form.message ? <InlineAlert tone="danger">{form.message}</InlineAlert> : null}
          <AccountFields value={account} onChange={setAccount} form={form} />
          <div className="border-t pt-4">
            <p className="mb-3 text-label font-semibold text-heading">Data kesiswaan</p>
            <FormRow>
              <Field label="Nomor induk" htmlFor="student-number" error={form.fields.student_number}>
                <Input id="student-number" maxLength={40} value={studentNumber} onChange={(e) => setStudentNumber(e.target.value)} />
              </Field>
              <Field label="NISN" htmlFor="student-nisn" error={form.fields.nisn}>
                <Input id="student-nisn" maxLength={20} value={nisn} onChange={(e) => setNisn(e.target.value)} />
              </Field>
            </FormRow>
            <FormRow>
              <Field label="Tanggal masuk" htmlFor="student-admitted" error={form.fields.admitted_on}>
                <Input id="student-admitted" type="date" value={admittedOn} onChange={(e) => setAdmittedOn(e.target.value)} />
              </Field>
              <Field label="Nilai kelulusan" htmlFor="student-grade" hint="Isi 0 bila belum lulus." error={form.fields.graduation_grade}>
                <Input id="student-grade" type="number" min={0} max={100} value={graduationGrade} onChange={(e) => setGraduationGrade(e.target.value)} />
              </Field>
            </FormRow>
            <Field label="Sekolah asal" htmlFor="student-previous" error={form.fields.previous_school}>
              <Input id="student-previous" maxLength={200} value={previousSchool} onChange={(e) => setPreviousSchool(e.target.value)} />
            </Field>
          </div>
        </form>
      </Modal>

      {detail ? (
        <StudentDetail
          key={detail.id}
          student={detail}
          onClose={() => setDetail(null)}
          onChanged={() => query.refetch()}
        />
      ) : null}
    </>
  );
}

function StudentDetail({
  student,
  onClose,
  onChanged,
}: {
  student: Student;
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const periods = useApi<Period[]>("academic-periods?limit=100");
  const classes = useApi<ClassRoom[]>("classes?limit=100");
  const openPeriod = (periods.data ?? []).find((row) => row.status === "open");
  const [periodId, setPeriodId] = useState(openPeriod?.id ?? "");
  const [classId, setClassId] = useState("");
  const [pending, setPending] = useState(false);
  const enrollments = useApi<Enrollment[]>(
    periodId ? `student-enrollments?period_id=${periodId}&student_id=${student.id}&limit=50` : null,
  );
  const classMap = new Map((classes.data ?? []).map((row) => [row.id, row]));

  async function enroll(event: React.FormEvent) {
    event.preventDefault();
    if (!periodId || !classId) return;
    setPending(true);
    try {
      await api("student-enrollments", {
        method: "POST",
        body: { student_id: student.id, period_id: periodId, class_id: classId },
      });
      toast.success("Siswa ditempatkan", "Data kelas dan daftar peserta ujian diperbarui.");
      setClassId("");
      enrollments.refetch();
      onChanged();
    } catch (cause) {
      toast.error("Penempatan gagal", cause instanceof Error ? cause.message : undefined);
    } finally {
      setPending(false);
    }
  }

  async function toggleActive() {
    setPending(true);
    try {
      if (student.status === "active") {
        await api(`students/${student.id}?expected_revision=${student.member.revision}`, { method: "DELETE" });
        toast.success("Siswa dinonaktifkan", "Riwayat akademik tetap tersimpan.");
      } else {
        await api(`students/${student.id}/restore`, {
          method: "POST",
          body: { expected_revision: student.member.revision },
        });
        toast.success("Siswa diaktifkan kembali");
      }
      onChanged();
      onClose();
    } catch (cause) {
      toast.error("Status gagal diubah", cause instanceof Error ? cause.message : undefined);
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={student.member.full_name}
      description={student.member.email}
      size="lg"
      footer={
        <>
          <Button variant={student.status === "active" ? "danger" : "secondary"} onClick={() => void toggleActive()} disabled={pending}>
            {student.status === "active" ? "Nonaktifkan siswa" : "Aktifkan kembali"}
          </Button>
          <Button onClick={onClose}>Tutup</Button>
        </>
      }
    >
      <div className="space-y-5">
        <dl className="grid gap-3 rounded-panel border bg-surface-2/40 p-4 sm:grid-cols-2">
          <div>
            <dt className="text-meta uppercase tracking-[0.06em] text-muted">Nomor induk</dt>
            <dd className="num mt-0.5 text-label font-semibold">{student.student_number ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-meta uppercase tracking-[0.06em] text-muted">NISN</dt>
            <dd className="num mt-0.5 text-label font-semibold">{student.nisn ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-meta uppercase tracking-[0.06em] text-muted">Status</dt>
            <dd className="mt-0.5"><Badge tone={student.status === "active" ? "success" : "neutral"}>{statusLabel(student.status)}</Badge></dd>
          </div>
          <div>
            <dt className="text-meta uppercase tracking-[0.06em] text-muted">Masuk</dt>
            <dd className="mt-0.5 text-label font-semibold">{formatDate(student.admitted_on)}</dd>
          </div>
        </dl>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-label font-semibold text-heading">Penempatan kelas</p>
            <div className="w-48">
              <Select aria-label="Pilih semester penempatan" value={periodId} onChange={(e) => setPeriodId(e.target.value)}>
                {(periods.data ?? []).map((period) => (
                  <option key={period.id} value={period.id}>Semester {period.semester} · {period.year_start}</option>
                ))}
              </Select>
            </div>
          </div>
          {enrollments.error ? (
            <ErrorState message={enrollments.error} onRetry={enrollments.refetch} compact />
          ) : enrollments.loading && !enrollments.data ? (
            <div className="skeleton mt-3 h-12 w-full" />
          ) : (enrollments.data?.length ?? 0) === 0 ? (
            <div className="mt-3 rounded-control border border-dashed px-4 py-4 text-label text-muted">
              Belum ditempatkan pada semester ini.
            </div>
          ) : (
            <ul className="mt-3 space-y-2">
              {enrollments.data?.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 rounded-control border px-3 py-2.5">
                  <span className="text-label font-semibold">{classMap.get(row.class_id)?.name ?? "Kelas"}</span>
                  <Badge tone={statusTone(row.state)}>{statusLabel(row.state)}</Badge>
                </li>
              ))}
            </ul>
          )}

          {student.status === "active" ? (
            <form onSubmit={enroll} className="mt-3 flex flex-wrap items-end gap-2 rounded-panel border bg-surface p-3">
              <div className="min-w-40 flex-1">
                <Field label="Kelas" htmlFor="enroll-class" required>
                  <Select id="enroll-class" required value={classId} onChange={(e) => setClassId(e.target.value)}>
                    <option value="">Pilih kelas</option>
                    {(classes.data ?? []).map((row) => (
                      <option key={row.id} value={row.id}>{row.name}</option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Button type="submit" variant="primary" loading={pending} disabled={!periodId || !classId}>
                Tempatkan
              </Button>
            </form>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}

function TeacherTab() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"active" | "inactive">("active");
  const query = useApi<Teacher[]>(`teachers?limit=100${statusFilter === "inactive" ? "&active=false" : ""}`);
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState<AccountValue>(EMPTY_ACCOUNT);
  const [employeeNumber, setEmployeeNumber] = useState("");
  const [nip, setNip] = useState("");
  const [employment, setEmployment] = useState("");
  const [qualification, setQualification] = useState("");
  const [joinedOn, setJoinedOn] = useState("");
  const [detail, setDetail] = useState<Teacher | null>(null);
  const [pending, setPending] = useState(false);
  const form = useFormErrors();

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (query.data ?? []).filter(
      (row) => !term || row.member.full_name.toLowerCase().includes(term) || row.member.email.toLowerCase().includes(term),
    );
  }, [query.data, search]);

  function create() {
    setAccount(EMPTY_ACCOUNT);
    setEmployeeNumber("");
    setNip("");
    setEmployment("");
    setQualification("");
    setJoinedOn("");
    form.reset();
    setOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    form.reset();
    setPending(true);
    try {
      await api("teachers/register", {
        method: "POST",
        body: {
          ...accountBody(account),
          employee_number: employeeNumber.trim() || null,
          nip: nip.trim() || null,
          employment_type: employment || null,
          qualification: qualification.trim() || null,
          joined_on: joinedOn || null,
        },
      });
      toast.success("Guru terdaftar", "Akun guru siap dipakai untuk penugasan mengajar.");
      setOpen(false);
      query.refetch();
    } catch (cause) {
      form.capture(cause);
    } finally {
      setPending(false);
    }
  }

  const columns: Column<Teacher>[] = [
    {
      key: "name",
      header: "Nama",
      primary: true,
      render: (row) => (
        <div>
          <p className="font-semibold">{row.member.full_name}</p>
          <p className="text-meta text-muted">{row.member.email}</p>
        </div>
      ),
    },
    { key: "employee", header: "Nomor pegawai", render: (row) => <span className="num">{row.employee_number ?? "—"}</span> },
    { key: "employment", header: "Status kerja", render: (row) => (row.employment_type ? statusLabel(row.employment_type) : "—") },
    {
      key: "status",
      header: "Akun",
      render: (row) => (
        <Badge tone={row.member.membership_active ? "success" : "neutral"}>
          {row.member.membership_active ? "Aktif" : "Nonaktif"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <Button size="sm" variant="secondary" onClick={() => setDetail(row)}>Detail</Button>
      ),
    },
  ];

  return (
    <>
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="text-h3 font-semibold">Guru</h2>
            <p className="mt-1 text-label text-muted">Akun guru, status kepegawaian, dan penugasan.</p>
          </div>
          <Button variant="primary" icon={<Plus className="size-4" aria-hidden />} onClick={create}>Daftarkan guru</Button>
        </div>
        <div className="p-5">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <div className="w-full max-w-xs">
              <SearchInput value={search} onChange={setSearch} label="Cari guru" placeholder="Cari nama atau email" />
            </div>
            <div className="w-44">
              <Select aria-label="Filter status guru" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "active" | "inactive")}>
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </Select>
            </div>
          </div>
          {query.error ? <ErrorState message={query.error} onRetry={query.refetch} compact /> : (
            <DataTable
              columns={columns}
              rows={rows}
              rowKey={(row) => row.id}
              loading={query.loading}
              empty={
                <EmptyState
                  icon={Users}
                  title={search ? "Tidak ada guru yang cocok" : "Belum ada guru"}
                  description={search ? "Coba kata kunci lain." : "Daftarkan guru agar bisa ditugaskan ke kelas dan menyusun ujian."}
                  compact
                  action={!search ? <Button size="sm" variant="primary" onClick={create}>Daftarkan guru</Button> : undefined}
                />
              }
            />
          )}
        </div>
      </section>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Daftarkan guru"
        description="Akun guru dibuat bersama profil kepegawaiannya."
        size="lg"
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
            <Button variant="primary" type="submit" form="teacher-form" loading={pending}>Daftarkan</Button>
          </>
        }
      >
        <form id="teacher-form" onSubmit={save} className="space-y-4">
          {form.message ? <InlineAlert tone="danger">{form.message}</InlineAlert> : null}
          <AccountFields value={account} onChange={setAccount} form={form} />
          <div className="border-t pt-4">
            <p className="mb-3 text-label font-semibold text-heading">Data kepegawaian</p>
            <FormRow>
              <Field label="Nomor pegawai" htmlFor="teacher-employee" error={form.fields.employee_number}>
                <Input id="teacher-employee" maxLength={40} value={employeeNumber} onChange={(e) => setEmployeeNumber(e.target.value)} />
              </Field>
              <Field label="NIP" htmlFor="teacher-nip" error={form.fields.nip}>
                <Input id="teacher-nip" maxLength={30} value={nip} onChange={(e) => setNip(e.target.value)} />
              </Field>
            </FormRow>
            <FormRow>
              <Field label="Status kerja" htmlFor="teacher-employment">
                <Select id="teacher-employment" value={employment} onChange={(e) => setEmployment(e.target.value)}>
                  <option value="">Belum diisi</option>
                  <option value="permanent">Tetap</option>
                  <option value="contract">Kontrak</option>
                  <option value="honorary">Honorer</option>
                </Select>
              </Field>
              <Field label="Tanggal bergabung" htmlFor="teacher-joined">
                <Input id="teacher-joined" type="date" value={joinedOn} onChange={(e) => setJoinedOn(e.target.value)} />
              </Field>
            </FormRow>
            <Field label="Kualifikasi" htmlFor="teacher-qualification" error={form.fields.qualification}>
              <Input id="teacher-qualification" maxLength={200} value={qualification} onChange={(e) => setQualification(e.target.value)} />
            </Field>
          </div>
        </form>
      </Modal>

      {detail ? (
        <Modal
          open
          onClose={() => setDetail(null)}
          title={detail.member.full_name}
          description={detail.member.email}
          footer={<Button onClick={() => setDetail(null)}>Tutup</Button>}
        >
          <dl className="grid gap-3 sm:grid-cols-2">
            <div><dt className="text-meta text-muted">Nomor pegawai</dt><dd className="num text-label font-semibold">{detail.employee_number ?? "—"}</dd></div>
            <div><dt className="text-meta text-muted">NIP</dt><dd className="num text-label font-semibold">{detail.nip ?? "—"}</dd></div>
            <div><dt className="text-meta text-muted">Status kerja</dt><dd className="text-label font-semibold">{detail.employment_type ? statusLabel(detail.employment_type) : "—"}</dd></div>
            <div><dt className="text-meta text-muted">Bergabung</dt><dd className="text-label font-semibold">{formatDate(detail.joined_on)}</dd></div>
            <div className="sm:col-span-2"><dt className="text-meta text-muted">Kualifikasi</dt><dd className="text-label font-semibold">{detail.qualification ?? "—"}</dd></div>
          </dl>
        </Modal>
      ) : null}
    </>
  );
}

function AdminTab() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const query = useApi<SchoolAdmin[]>("school-admins?limit=100");
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState<AccountValue>(EMPTY_ACCOUNT);
  const [pending, setPending] = useState(false);
  const form = useFormErrors();

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (query.data ?? []).filter(
      (row) => !term || row.member.full_name.toLowerCase().includes(term) || row.member.email.toLowerCase().includes(term),
    );
  }, [query.data, search]);

  function create() {
    setAccount(EMPTY_ACCOUNT);
    form.reset();
    setOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    form.reset();
    setPending(true);
    try {
      await api("school-admins", { method: "POST", body: accountBody(account) });
      toast.success("Admin sekolah ditambahkan", "Akun ini memiliki akses penuh ke sekolah.");
      setOpen(false);
      query.refetch();
    } catch (cause) {
      form.capture(cause);
    } finally {
      setPending(false);
    }
  }

  const columns: Column<SchoolAdmin>[] = [
    {
      key: "name",
      header: "Nama",
      primary: true,
      render: (row) => (
        <div>
          <p className="font-semibold">{row.member.full_name}</p>
          <p className="text-meta text-muted">{row.member.email}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge tone={row.member.membership_active ? "success" : "neutral"}>
          {row.member.membership_active ? "Aktif" : "Nonaktif"}
        </Badge>
      ),
    },
    { key: "since", header: "Bergabung", render: (row) => formatDate(row.member.birth_date) === "—" ? "—" : "—" },
  ];

  return (
    <>
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="text-h3 font-semibold">Admin sekolah</h2>
            <p className="mt-1 text-label text-muted">Akses penuh ke katalog, direktori, dan seluruh ujian.</p>
          </div>
          <Button variant="primary" icon={<Plus className="size-4" aria-hidden />} onClick={create}>Tambah admin</Button>
        </div>
        <div className="p-5">
          <div className="mb-3 max-w-xs">
            <SearchInput value={search} onChange={setSearch} label="Cari admin" placeholder="Cari nama atau email" />
          </div>
          {query.error ? <ErrorState message={query.error} onRetry={query.refetch} compact /> : (
            <DataTable
              columns={columns}
              rows={rows}
              rowKey={(row) => row.id}
              loading={query.loading}
              empty={<EmptyState icon={ShieldCheck} title="Belum ada admin lain" description="Anda tetap bisa mengelola sekolah sendiri." compact />}
            />
          )}
        </div>
      </section>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Tambah admin sekolah"
        description="Admin baru langsung mendapat akses penuh. Pastikan alasannya jelas."
        size="lg"
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
            <Button variant="primary" type="submit" form="admin-form" loading={pending}>Tambah admin</Button>
          </>
        }
      >
        <form id="admin-form" onSubmit={save} className="space-y-4">
          {form.message ? <InlineAlert tone="danger">{form.message}</InlineAlert> : null}
          <AccountFields value={account} onChange={setAccount} form={form} />
        </form>
      </Modal>
    </>
  );
}
