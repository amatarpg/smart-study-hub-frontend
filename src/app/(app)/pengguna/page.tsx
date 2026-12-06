"use client";

import { Link2, Plus, ShieldCheck, Users } from "lucide-react";
import { useState } from "react";
import { useSession } from "@/components/shell/session-provider";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Field, FormRow, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineAlert } from "@/components/ui/states";
import { DataTable, type Column } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { SearchInput } from "@/components/ui/search";
import { api, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useFormErrors } from "@/lib/forms";
import { useToast } from "@/components/ui/toast";
import type { Role, School, SchoolUser } from "@/lib/types";

const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  teacher: "Guru",
  student: "Siswa",
};

function roleTone(role: Role): "accent" | "info" | "neutral" {
  if (role === "admin") return "accent";
  if (role === "teacher") return "info";
  return "neutral";
}

interface UserForm {
  email: string;
  fullName: string;
  password: string;
  role: "teacher" | "student";
}

const EMPTY_USER: UserForm = { email: "", fullName: "", password: "", role: "student" };

export default function PenggunaPage() {
  const { session } = useSession();
  const users = useApi<SchoolUser[]>("users?limit=100");
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [formValue, setFormValue] = useState<UserForm>(EMPTY_USER);
  const [pending, setPending] = useState(false);
  const form = useFormErrors();

  if (!session) return <PageSkeleton />;
  const isAdmin = session.school.role === "admin";
  if (!isAdmin) {
    return (
      <PageHeader eyebrow="Pengguna" title="Khusus admin" description="Pengelolaan pengguna sekolah hanya untuk admin." />
    );
  }

  const rows = (users.data ?? []).filter((row) => {
    const term = search.trim().toLowerCase();
    return !term || row.full_name.toLowerCase().includes(term) || row.email.toLowerCase().includes(term);
  });

  function create() {
    setFormValue(EMPTY_USER);
    form.reset();
    setOpen(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    form.reset();
    setPending(true);
    try {
      await api("users", {
        method: "POST",
        body: {
          email: formValue.email.trim().toLowerCase(),
          full_name: formValue.fullName.trim(),
          password: formValue.password,
          role: formValue.role,
        },
      });
      toast.success("Pengguna dibuat", "Akun baru otomatis menjadi anggota sekolah ini.");
      setOpen(false);
      users.refetch();
    } catch (cause) {
      form.capture(cause);
    } finally {
      setPending(false);
    }
  }

  const columns: Column<SchoolUser>[] = [
    {
      key: "user",
      header: "Nama",
      primary: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-heading">{row.full_name}</p>
          <p className="text-meta text-muted">{row.email}</p>
        </div>
      ),
    },
    { key: "role", header: "Peran", render: (row) => <Badge tone={roleTone(row.role)}>{ROLE_LABEL[row.role]}</Badge> },
    {
      key: "status",
      header: "Keanggotaan",
      render: (row) => (
        <Badge tone={row.membership_active ? "success" : "neutral"}>
          {row.membership_active ? "Aktif" : "Nonaktif"}
        </Badge>
      ),
    },
    {
      key: "platform",
      header: "Admin platform",
      render: (row) => (row.is_platform_admin ? <Badge tone="accent">Ya</Badge> : <span className="text-meta text-muted">—</span>),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Pengguna · ${session.school.name}`}
        title="Pengguna sekolah"
        description="Semua akun yang pernah terhubung dengan sekolah ini beserta perannya."
      />

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="text-h3 font-semibold">Daftar pengguna</h2>
            <p className="mt-1 text-label text-muted">Maksimal 100 pengguna pertama ditampilkan.</p>
          </div>
          <Button variant="primary" icon={<Plus className="size-4" aria-hidden />} onClick={create}>
            Buat pengguna
          </Button>
        </div>
        <div className="p-5">
          <div className="mb-3 max-w-xs">
            <SearchInput value={search} onChange={setSearch} label="Cari pengguna" placeholder="Cari nama atau email" />
          </div>
          {users.error ? (
            <ErrorState message={users.error} onRetry={users.refetch} compact />
          ) : (
            <DataTable
              columns={columns}
              rows={rows}
              rowKey={(row) => row.id}
              loading={users.loading}
              empty={
                <EmptyState icon={Users} title="Tidak ada pengguna" description="Belum ada akun yang cocok dengan pencarian." compact />
              }
            />
          )}
        </div>
      </section>

      <SsoPanel onNotify={toast} />

      <PlatformPanel
        platformAdmin={session.user.is_platform_admin}
        users={users.data ?? []}
        onMembership={users.refetch}
        onNotify={toast}
      />

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Buat pengguna baru"
        description="Password minimal 12 karakter. Peran admin sekolah ditambahkan lewat menu Direktori."
        size="lg"
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={pending}>Batal</Button>
            <Button variant="primary" type="submit" form="user-form" loading={pending}>Simpan</Button>
          </>
        }
      >
        <form id="user-form" onSubmit={save} className="space-y-4">
          {form.message ? <InlineAlert tone="danger">{form.message}</InlineAlert> : null}
          <FormRow>
            <Field label="Nama lengkap" htmlFor="user-name" required error={form.fields.full_name}>
              <Input id="user-name" required maxLength={120} value={formValue.fullName} onChange={(e) => setFormValue((v) => ({ ...v, fullName: e.target.value }))} />
            </Field>
            <Field label="Email" htmlFor="user-email" required error={form.fields.email}>
              <Input id="user-email" type="email" required value={formValue.email} onChange={(e) => setFormValue((v) => ({ ...v, email: e.target.value }))} />
            </Field>
          </FormRow>
          <FormRow>
            <Field label="Password" htmlFor="user-password" required error={form.fields.password} hint="Minimal 12 karakter.">
              <Input id="user-password" type="password" required minLength={12} value={formValue.password} onChange={(e) => setFormValue((v) => ({ ...v, password: e.target.value }))} />
            </Field>
            <Field label="Peran awal" htmlFor="user-role">
              <Select id="user-role" value={formValue.role} onChange={(e) => setFormValue((v) => ({ ...v, role: e.target.value as "teacher" | "student" }))}>
                <option value="student">Siswa</option>
                <option value="teacher">Guru</option>
              </Select>
            </Field>
          </FormRow>
        </form>
      </Modal>
    </div>
  );
}

function SsoPanel({ onNotify }: { onNotify: { success: (title: string, detail?: string) => void; error: (message: string) => void } }) {  const [userId, setUserId] = useState("");
  const [subject, setSubject] = useState("");
  const [pending, setPending] = useState(false);
  const [linked, setLinked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function link(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      await api("auth/sso/identities", {
        method: "POST",
        body: { user_id: userId.trim(), subject: subject.trim() },
      });
      setLinked(`${subject.trim()} → ${userId.trim()}`);
      setSubject("");
      onNotify.success("Identitas SSO tertaut");
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="card p-5">
      <h2 className="text-h3 font-semibold flex items-center gap-2">
        <Link2 className="size-4 text-brand" aria-hidden /> Identitas SSO
      </h2>
      <p className="mt-1 text-label text-muted">
        Tautkan akun backend ke subjek IdP eksternal (OIDC). Endpoint ini tidak mengembalikan isi; keberhasilan dilihat dari kode 201.
      </p>
      {error ? <div className="mt-3"><InlineAlert tone="danger" title="Penautan gagal">{error}</InlineAlert></div> : null}
      {linked ? <div className="mt-3"><InlineAlert tone="success" title="Tertaut">{linked}</InlineAlert></div> : null}
      <form onSubmit={link} className="mt-4 space-y-3">
        <FormRow>
          <Field label="ID pengguna backend" htmlFor="sso-user" required>
            <Input id="sso-user" required value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="uuid pengguna…" />
          </Field>
          <Field label="Subjek IdP" htmlFor="sso-subject" required hint="Kolom `sub` pada token IdP.">
            <Input id="sso-subject" required value={subject} onChange={(e) => setSubject(e.target.value)} />
          </Field>
        </FormRow>
        <div className="flex justify-end">
          <Button type="submit" variant="primary" icon={<ShieldCheck className="size-4" aria-hidden />} loading={pending}>
            Tautkan identitas
          </Button>
        </div>
      </form>
    </section>
  );
}

function PlatformPanel({
  platformAdmin,
  users,
  onMembership,
  onNotify,
}: {
  platformAdmin: boolean;
  users: SchoolUser[];
  onMembership: () => Promise<void> | void;
  onNotify: { success: (title: string, detail?: string) => void; error: (message: string) => void };
}) {
  const [school, setSchool] = useState({ code: "", name: "", level: "SMA" });
  const [link, setLink] = useState({ user_id: "", role: "student" });
  const [busy, setBusy] = useState<"school" | "membership" | null>(null);
  const [created, setCreated] = useState<School | null>(null);
  const schoolErrors = useFormErrors();
  const linkErrors = useFormErrors();

  async function createSchool(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy("school");
    try {
      const result = await api<School>("schools", {
        method: "POST",
        body: { code: school.code.trim(), name: school.name.trim(), level: school.level },
      });
      setCreated(result);
      setSchool({ code: "", name: "", level: "SMA" });
      schoolErrors.reset();
      onNotify.success("Sekolah dibuat", `${result.name} (${result.code}) siap dipakai.`);
    } catch (cause) {
      schoolErrors.capture(cause);
    } finally {
      setBusy(null);
    }
  }

  async function addMembership(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!link.user_id) {
      onNotify.error("Pilih akun yang akan ditambahkan.");
      return;
    }
    setBusy("membership");
    linkErrors.reset();
    try {
      await api("schools/current/memberships", {
        method: "POST",
        body: { user_id: link.user_id, role: link.role },
      });
      setLink({ user_id: "", role: "student" });
      onNotify.success("Keanggotaan ditambahkan", "Akun langsung aktif di sekolah ini.");
      await onMembership();
    } catch (cause) {
      linkErrors.capture(cause);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="card overflow-hidden">
        <div className="border-b px-5 py-4">
          <h2 className="text-h3 font-semibold">Buat sekolah</h2>
          <p className="mt-1 text-label text-muted">Hanya platform admin. Sekolah baru tanpa anggota.</p>
        </div>
        <form className="space-y-4 p-5" onSubmit={createSchool} noValidate>
          {!platformAdmin ? (
            <InlineAlert tone="info" title="Butuh akses platform admin">
              Akun Anda admin sekolah, bukan admin platform. Form tetap tampil untuk demo, namun backend
              menolak dengan 403.
            </InlineAlert>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Kode sekolah" htmlFor="school-code" error={schoolErrors.fields.code} required>
              <Input
                id="school-code"
                className="uppercase"
                value={school.code}
                onChange={(event) => setSchool({ ...school, code: event.target.value })}
                placeholder="SMAN1BDG"
                autoComplete="off"
                invalid={Boolean(schoolErrors.fields.code)}
                required
              />
            </Field>
            <Field label="Tingkat" htmlFor="school-level" error={schoolErrors.fields.level} required>
              <Select
                id="school-level"
                value={school.level}
                onChange={(event) => setSchool({ ...school, level: event.target.value })}
              >
                <option value="SMP">SMP</option>
                <option value="SMA">SMA</option>
                <option value="SMK">SMK</option>
              </Select>
            </Field>
          </div>
          <Field label="Nama sekolah" htmlFor="school-name" error={schoolErrors.fields.name} required>
            <Input
              id="school-name"
              value={school.name}
              onChange={(event) => setSchool({ ...school, name: event.target.value })}
              placeholder="SMA Negeri 1 Bandung"
              invalid={Boolean(schoolErrors.fields.name)}
              required
            />
          </Field>
          {schoolErrors.message ? <InlineAlert tone="danger" title="Gagal membuat sekolah">{schoolErrors.message}</InlineAlert> : null}
          <div className="flex items-center justify-between gap-3">
            <span className="text-meta text-muted">
              {created ? `Terakhir dibuat: ${created.name}` : "Kode dan nama wajib unik."}
            </span>
            <Button type="submit" loading={busy === "school"} icon={<Plus className="size-4" aria-hidden />}>
              Buat sekolah
            </Button>
          </div>
        </form>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b px-5 py-4">
          <h2 className="text-h3 font-semibold">Tambah keanggotaan</h2>
          <p className="mt-1 text-label text-muted">
            Tautkan akun platform yang sudah ada ke sekolah ini dengan peran tertentu.
          </p>
        </div>
        <form className="space-y-4 p-5" onSubmit={addMembership} noValidate>
          <Field label="Akun" htmlFor="membership-user" error={linkErrors.fields.user_id} required>
            <Select
              id="membership-user"
              value={link.user_id}
              onChange={(event) => setLink({ ...link, user_id: event.target.value })}
              invalid={Boolean(linkErrors.fields.user_id)}
              required
            >
              <option value="">Pilih akun…</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.full_name} · {user.email}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Peran" htmlFor="membership-role" error={linkErrors.fields.role} required>
            <Select
              id="membership-role"
              value={link.role}
              onChange={(event) => setLink({ ...link, role: event.target.value })}
            >
              <option value="student">Siswa</option>
              <option value="teacher">Guru</option>
              <option value="admin">Admin sekolah</option>
            </Select>
          </Field>
          {linkErrors.message ? <InlineAlert tone="danger" title="Gagal menambah keanggotaan">{linkErrors.message}</InlineAlert> : null}
          <div className="flex justify-end">
            <Button
              type="submit"
              loading={busy === "membership"}
              icon={<Users className="size-4" aria-hidden />}
            >
              Tambahkan
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
