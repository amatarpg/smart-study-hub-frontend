"use client";

import { ScrollText, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { useSession } from "@/components/shell/session-provider";
import { auditLabel } from "@/components/dashboard/admin-dashboard";
import { PageHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState, InlineAlert } from "@/components/ui/states";
import { DataTable, type Column } from "@/components/ui/table";
import { useApi } from "@/lib/hooks";
import { formatDateTime, relativeTime } from "@/lib/format";
import type { AuditEntry } from "@/lib/types";

export default function AuditPage() {
  const { session } = useSession();
  const [search, setSearch] = useState("");
  const query = useApi<AuditEntry[]>("academic-audit?limit=100");

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (query.data ?? []).filter(
      (row) =>
        !term ||
        row.action.toLowerCase().includes(term) ||
        row.resource_id.toLowerCase().includes(term) ||
        auditLabel(row.action).toLowerCase().includes(term),
    );
  }, [query.data, search]);

  if (!session) return <PageSkeleton />;
  if (session.school.role !== "admin") {
    return (
      <PageHeader eyebrow="Jejak audit" title="Hanya admin sekolah" description="Jejak perubahan hanya dapat dibaca admin sekolah." />
    );
  }

  const columns: Column<AuditEntry>[] = [
    {
      key: "action",
      header: "Tindakan",
      primary: true,
      render: (row) => (
        <div>
          <p className="font-semibold">{auditLabel(row.action)}</p>
          <p className="text-meta text-muted">{row.action}</p>
        </div>
      ),
    },
    {
      key: "resource",
      header: "Objek",
      render: (row) => <span className="num text-meta text-muted">{row.resource_id.slice(0, 8)}…</span>,
    },
    {
      key: "time",
      header: "Waktu",
      render: (row) => (
        <div>
          <p className="num text-label">{formatDateTime(row.created_at)}</p>
          <p className="text-meta text-muted">{relativeTime(row.created_at)}</p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Jejak audit · ${session.school.name}`}
        title="Riwayat perubahan"
        description="Catatan server untuk tindakan administratif: pembuatan, perubahan status, publikasi ujian, dan rilis hasil. Tidak dapat diubah dari aplikasi."
      />

      <InlineAlert tone="info" title="Cara membaca">
        Setiap baris adalah peristiwa yang disimpan backend. ID objek dapat dipakai untuk menelusuri data terkait.
      </InlineAlert>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="text-h3 font-semibold">Peristiwa terbaru</h2>
            <p className="mt-1 text-label text-muted">Maksimal 100 peristiwa terakhir.</p>
          </div>
          <div className="w-full max-w-xs">
            <SearchInput value={search} onChange={setSearch} label="Cari jejak audit" placeholder="Cari tindakan atau ID" />
          </div>
        </div>
        <div className="p-5">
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
                  icon={search ? ScrollText : ShieldCheck}
                  title={search ? "Tidak ada peristiwa yang cocok" : "Belum ada aktivitas"}
                  description={search ? "Coba kata kunci lain." : "Perubahan administrasi akan muncul di sini secara otomatis."}
                  compact
                />
              }
            />
          )}
        </div>
      </section>
    </div>
  );
}
