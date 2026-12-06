"use client";

import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, ShieldCheck } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { cn } from "@/components/ui/cn";

const DEMO_ACCOUNTS = [
  { role: "admin", label: "Admin", email: "admin@demo.sshf", note: "Akses penuh sekolah" },
  { role: "teacher", label: "Guru", email: "teacher@demo.sshf", note: "Soal, modul, ujian" },
  { role: "student", label: "Siswa", email: "s1@demo.sshf", note: "Kerjakan ujian" },
] as const;

function nextTarget(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [demoRole, setDemoRole] = useState<string | null>(null);
  const passwordId = useId();
  const emailId = useId();
  const errorId = useId();
  const busy = pending || demoRole !== null;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Email dan kata sandi wajib diisi.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await response.json().catch(() => null)) as
        | { error?: { message?: string } }
        | null;
      if (!response.ok) {
        setError(data?.error?.message ?? "Tidak dapat masuk. Coba lagi.");
        return;
      }
      window.location.assign(nextTarget());
    } catch {
      setError("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setPending(false);
    }
  }

  async function signInDemo(role: string) {
    setError(null);
    setDemoRole(role);
    try {
      const response = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = (await response.json().catch(() => null)) as
        | { error?: { message?: string } }
        | null;
      if (!response.ok) {
        setError(data?.error?.message ?? "Akun demo tidak dapat dipakai sekarang.");
        return;
      }
      window.location.assign(nextTarget());
    } catch {
      setError("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setDemoRole(null);
    }
  }

  return (
    <div className="mt-7">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error ? (
          <div
            id={errorId}
            role="alert"
            className="flex items-start gap-2.5 rounded-control border border-danger/25 bg-danger-soft px-3.5 py-3 text-danger"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p className="text-label font-medium">{error}</p>
          </div>
        ) : null}

        <Field label="Email sekolah" htmlFor={emailId} required>
          <Input
            id={emailId}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            placeholder="nama@sekolah.sch.id"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            invalid={Boolean(error) && !email.trim()}
            aria-describedby={error ? errorId : undefined}
            autoFocus
          />
        </Field>

        <Field label="Kata sandi" htmlFor={passwordId} required>
          <div className="relative">
            <Input
              id={passwordId}
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Kata sandi akun"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              invalid={Boolean(error) && !password}
              aria-describedby={error ? errorId : undefined}
              className="pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-0.5 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-control text-muted transition-colors hover:bg-surface-2 hover:text-text"
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
        </Field>

        <Button type="submit" variant="primary" loading={pending} disabled={busy} className="w-full">
          {pending ? "Memeriksa akun" : "Masuk ke ruang kerja"}
          {!pending ? <ArrowRight className="size-4" aria-hidden /> : null}
        </Button>
      </form>

      <div className="mt-6 rounded-panel border bg-surface-2/50 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="text-label font-semibold text-text">Masuk cepat akun demo</p>
          <span className="text-meta text-muted">Tanpa mengetik kata sandi</span>
        </div>
        <p className="mt-1 text-meta text-muted">
          Tiga akun contoh di SMA Demo SSHF. Peran menentukan isi ruang kerja.
        </p>
        <div className="mt-3 space-y-1.5">
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.role}
              type="button"
              onClick={() => signInDemo(account.role)}
              disabled={busy}
              className={cn(
                "group flex w-full items-center justify-between gap-3 rounded-control border border-transparent bg-surface px-3 py-2.5 text-left transition-colors",
                "hover:border-accent/30 hover:bg-accent-soft/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60",
              )}
            >
              <span className="min-w-0">
                <span className="block text-label font-semibold text-text">
                  {account.label}
                  <span className="ml-2 font-normal text-muted">{account.note}</span>
                </span>
                <span className="block truncate text-meta text-muted">{account.email}</span>
              </span>
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-muted transition-colors group-hover:bg-accent group-hover:text-on-accent">
                {demoRole === account.role ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <ArrowRight className="size-4" aria-hidden />
                )}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex items-start gap-2 text-meta text-muted">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <p>
          Sesi disimpan sebagai cookie httpOnly dan token tidak pernah disimpan di peramban. Lupa
          kata sandi? Hubungi admin sekolah Anda.
        </p>
      </div>

      <div className="mt-6 flex items-center justify-center gap-2 border-t pt-4 text-meta text-muted-2">
        <Lock className="size-3.5" aria-hidden />
        Koneksi terenkripsi ke layanan akademik
      </div>
    </div>
  );
}
