"use client";

import { Building2, Check, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { RealtimePanel } from "@/components/akun/realtime-panel";
import { useSession } from "@/components/shell/session-provider";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { InlineAlert } from "@/components/ui/states";
import { roleLabel } from "@/lib/format";

export default function AkunPage() {
  const { session, switchSchool, switching, logout } = useSession();
  if (!session) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Akun · ${session.school.name}`}
        title="Akun dan sekolah"
        description="Peran dan sekolah aktif menentukan data yang terlihat. Token sesi tidak pernah disimpan di peramban."
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="card overflow-hidden">
          <div className="border-b px-5 py-4">
            <h2 className="text-h3 font-semibold">Profil sesi</h2>
            <p className="mt-1 text-label text-muted">Identitas yang dipakai backend pada setiap permintaan.</p>
          </div>
          <div className="p-5">
            <div className="flex items-center gap-4">
              <Avatar name={session.user.full_name} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-h3 font-semibold">{session.user.full_name}</p>
                <p className="truncate text-label text-muted">{session.user.email}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone="accent">{roleLabel(session.school.role)}</Badge>
                  {session.user.is_platform_admin ? <Badge tone="info">Platform admin</Badge> : null}
                  <Badge tone={session.user.is_active ? "success" : "neutral"}>
                    {session.user.is_active ? "Akun aktif" : "Akun nonaktif"}
                  </Badge>
                </div>
              </div>
            </div>

            <dl className="mt-5 grid gap-x-3 gap-y-4 border-t pt-4 sm:grid-cols-2">
              <div>
                <dt className="text-meta uppercase tracking-[0.06em] text-muted">Sekolah aktif</dt>
                <dd className="mt-1 text-label font-semibold">{session.school.name}</dd>
              </div>
              <div>
                <dt className="text-meta uppercase tracking-[0.06em] text-muted">Kode · jenjang</dt>
                <dd className="mt-1 text-label font-semibold">{session.school.code} · {session.school.level}</dd>
              </div>
              <div>
                <dt className="text-meta uppercase tracking-[0.06em] text-muted">Tingkat tersedia</dt>
                <dd className="mt-1 text-label font-semibold">{session.capabilities.grade_levels.join(", ")}</dd>
              </div>
              <div>
                <dt className="text-meta uppercase tracking-[0.06em] text-muted">Program keahlian</dt>
                <dd className="mt-1 text-label font-semibold">{session.capabilities.expertise_programs ? "Aktif (SMK)" : "Tidak berlaku"}</dd>
              </div>
            </dl>
          </div>
        </section>

        <div className="space-y-5">
          <section className="card overflow-hidden">
            <div className="border-b px-5 py-4">
              <h2 className="text-h3 font-semibold">Keanggotaan sekolah</h2>
              <p className="mt-1 text-label text-muted">Pindah sekolah mengganti konteks data secara menyeluruh.</p>
            </div>
            <div className="p-5">
              <ul className="space-y-2">
                {session.schools.map((school) => {
                  const active = school.id === session.school.id;
                  return (
                    <li key={school.id} className="flex items-center justify-between gap-3 rounded-panel border px-3 py-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-surface-2 text-muted">
                          <Building2 className="size-4" aria-hidden />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-label font-semibold">{school.name}</p>
                          <p className="text-meta text-muted">{roleLabel(school.role)} · {school.code}</p>
                        </div>
                      </div>
                      {active ? (
                        <Badge tone="success"><Check className="size-3" aria-hidden />Aktif</Badge>
                      ) : (
                        <Button size="sm" variant="secondary" loading={switching} onClick={() => void switchSchool(school.id)}>
                          Pindah
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>

          <RealtimePanel />

          <section className="card overflow-hidden">
            <div className="border-b px-5 py-4">
              <h2 className="text-h3 font-semibold">Tampilan dan sesi</h2>
            </div>
            <div className="space-y-3 p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <UserRound className="size-4 text-muted" aria-hidden />
                  <span className="text-label">Tema antarmuka</span>
                </div>
                <ThemeToggle />
              </div>
              <div className="flex items-start gap-2 rounded-control border bg-surface-2/50 px-3 py-2.5 text-meta text-muted">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                <p>
                  Sesi disimpan sebagai cookie httpOnly dengan refresh token yang dirotasi. Keluar akan
                  mencabut sesi di server.
                </p>
              </div>
              <Button variant="danger" className="w-full" onClick={() => void logout()} icon={<LogOut className="size-4" aria-hidden />}>
                Keluar dari akun
              </Button>
            </div>
          </section>
        </div>
      </div>

      <InlineAlert tone="info" title="Perubahan peran dan keanggotaan">
        Peran tidak dapat diubah dari antarmuka ini. Hubungi admin sekolah atau platform admin bila akses
        perlu disesuaikan. Semua tindakan administratif tercatat pada jejak audit.
      </InlineAlert>
    </div>
  );
}
