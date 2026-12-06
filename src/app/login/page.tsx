import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = {
  title: "Masuk",
};

export default function LoginPage() {
  return (
    <main id="main" tabIndex={-1} className="grid min-h-dvh bg-bg outline-none lg:grid-cols-[1.06fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-sidebar px-10 py-10 text-white lg:flex xl:px-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,.35) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(ellipse at 30% 20%, black, transparent 75%)",
          }}
          aria-hidden
        />
        <div className="relative flex items-center gap-3">
          <span className="inline-grid size-9 place-items-center rounded-[10px] bg-accent">
            <svg viewBox="0 0 32 32" className="size-9" aria-hidden>
              <path
                d="M8 11.3c2.65-1.45 5.3-1.45 8 0 2.7-1.45 5.35-1.45 8 0v9.4c-2.65-1.45-5.3-1.45-8 0-2.7-1.45-5.35-1.45-8 0v-9.4Z"
                fill="white"
                fillOpacity="0.94"
              />
              <path d="M16 11.6v9.1" stroke="#0E7C66" strokeWidth="1.4" />
            </svg>
          </span>
          <div>
            <p className="font-display text-[0.95rem] font-bold leading-tight">Smart Study Hub</p>
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-on-dark-muted">
              Ruang kerja sekolah
            </p>
          </div>
        </div>

        <div className="relative max-w-xl">
          <p className="flex items-center gap-2 text-meta font-semibold uppercase tracking-[0.14em] text-on-dark">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden />
            Smart Study Hub · SMA Demo SSHF
          </p>
          <h1 className="mt-5 font-display text-[clamp(2.3rem,1.7rem+2.2vw,3.4rem)] font-semibold leading-[1.04] tracking-[-0.045em] text-white">
            Satu ruang kerja untuk ujian, kelas, dan nilai
          </h1>
          <p className="mt-5 max-w-[46ch] text-[0.975rem] leading-relaxed text-on-dark">
            Admin menyiapkan tahun ajaran, guru menyusun ujian, siswa mengerjakan — semuanya di satu
            dasbor yang tahu peran Anda dan menyembunyikan sisanya.
          </p>
        </div>

        <div className="relative">
          <dl className="grid grid-cols-3 gap-6 border-t border-white/10 pt-6">
            {[
              { role: "Admin", task: "Menyiapkan tahun ajaran, orang, dan rombel" },
              { role: "Guru", task: "Menyusun bank soal, modul, dan ujian kelas" },
              { role: "Siswa", task: "Mengerjakan ujian dan membaca nilai yang dirilis" },
            ].map((item, index) => (
              <div key={item.role}>
                <dt className="flex items-center gap-2 text-label font-semibold text-white">
                  <span className="num text-meta text-accent-on-dark">{String(index + 1).padStart(2, "0")}</span>
                  {item.role}
                </dt>
                <dd className="mt-1.5 text-meta leading-relaxed text-on-dark-muted">{item.task}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-meta text-on-dark-muted">
            Dibangun untuk hari sekolah yang sibuk. Lingkungan demo.
          </p>
        </div>
      </section>

      <section className="flex flex-col px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        <div className="flex items-center gap-3 lg:hidden">
          <span className="inline-grid size-9 place-items-center rounded-[10px] bg-accent">
            <svg viewBox="0 0 32 32" className="size-9" aria-hidden>
              <path
                d="M8 11.3c2.65-1.45 5.3-1.45 8 0 2.7-1.45 5.35-1.45 8 0v9.4c-2.65-1.45-5.3-1.45-8 0-2.7-1.45-5.35-1.45-8 0v-9.4Z"
                fill="white"
                fillOpacity="0.94"
              />
              <path d="M16 11.6v9.1" stroke="#0E7C66" strokeWidth="1.4" />
            </svg>
          </span>
          <div>
            <p className="font-display text-[0.95rem] font-bold leading-tight text-heading">Smart Study Hub</p>
            <p className="text-[0.6875rem] font-medium uppercase tracking-[0.14em] text-muted">
              Ruang kerja sekolah
            </p>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[26rem]">
            <p className="eyebrow">Masuk ke ruang kerja</p>
            <h2 className="mt-2 font-display text-[1.9rem] font-semibold leading-tight tracking-[-0.03em] text-heading">
              Mulai dari antrean hari ini
            </h2>
            <p className="mt-2 text-body text-muted">
              Satu pintu masuk untuk admin, guru, dan siswa. Peran Anda menentukan isi ruang kerja.
            </p>

            <LoginForm />
          </div>
        </div>

        <p className="text-center text-meta text-muted-2">
          Smart Study Hub · SMA Demo SSHF · 2026
        </p>
      </section>
    </main>
  );
}
