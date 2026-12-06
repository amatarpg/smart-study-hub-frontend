"use client";

import { ArrowUpRight, CheckCircle2, Inbox } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";

export function DashboardHero({
  eyebrow,
  title,
  description,
  actions,
  aside,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden rounded-panel border bg-surface shadow-soft">
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[58%] border-l bg-surface-2/50 md:block" aria-hidden>
        <div className="app-grid absolute inset-0 opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-r from-surface via-surface/60 to-transparent" />
      </div>
      <div className="relative grid gap-6 p-5 sm:p-7 md:grid-cols-[minmax(0,1.6fr)_auto] md:items-center">
        <div>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta font-semibold uppercase tracking-[0.12em] text-muted">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden />
            <span className="truncate">{eyebrow}</span>
          </p>
          <h1 className="display-title mt-3">{title}</h1>
          <p className="mt-3 max-w-[60ch] text-body text-muted">{description}</p>
          {actions ? <div className="mt-5 flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
        {aside ? <div className="md:justify-self-end">{aside}</div> : null}
      </div>
    </section>
  );
}

export interface QueueStep {
  key: string;
  title: string;
  description: string;
  href: string;
  cta: string;
}

export function TaskQueue({
  steps,
  title = "Antrean hari ini",
  description = "Langkah yang membuka pekerjaan berikutnya.",
}: {
  steps: QueueStep[];
  title?: string;
  description?: string;
}) {
  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
        <div>
          <h2 className="text-h3 font-semibold">{title}</h2>
          <p className="mt-1 text-label text-muted">{description}</p>
        </div>
        <Badge tone={steps.length ? "warning" : "success"} dot>
          {steps.length ? `${steps.length} langkah` : "Tidak ada tunggakan"}
        </Badge>
      </div>
      {steps.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={CheckCircle2}
            title="Semua beres untuk sekarang"
            description="Tidak ada langkah administrasi yang menunggu. Lanjutkan ke ujian atau periksa katalog bila ada perubahan."
            compact
          />
        </div>
      ) : (
        <ol className="divide-y">
          {steps.map((step, index) => (
            <li key={step.key} className="queue-item" style={{ animationDelay: `${index * 45}ms` }}>
              <Link
                href={step.href}
                className="group flex items-start gap-3.5 px-5 py-4 transition-colors hover:bg-surface-2/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
              >
                <span className="num mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border bg-surface-2 text-meta font-semibold text-muted">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-label font-semibold text-heading">{step.title}</span>
                  <span className="mt-0.5 block text-meta leading-relaxed text-muted">{step.description}</span>
                </span>
                <span className="mt-0.5 hidden shrink-0 items-center gap-1 text-meta font-semibold text-accent sm:flex">
                  {step.cta}
                  <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function MiniEmpty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return <EmptyState icon={Inbox} title={title} description={description} action={action} compact />;
}

export function ListRow({
  leading,
  title,
  meta,
  trailing,
}: {
  leading?: ReactNode;
  title: ReactNode;
  meta: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 py-3">
      {leading ? <div className="shrink-0">{leading}</div> : null}
      <div className="min-w-0 flex-1">
        <div className="text-label font-semibold text-heading">{title}</div>
        <div className="mt-0.5 text-meta text-muted">{meta}</div>
      </div>
      {trailing ? <div className="shrink-0">{trailing}</div> : null}
    </div>
  );
}
