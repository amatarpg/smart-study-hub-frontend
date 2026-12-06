import Link from "next/link";
import { LogoMark, Wordmark } from "@/components/brand";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="grid min-h-dvh place-items-center bg-bg px-5 py-14 outline-none"
    >
      <section className="w-full max-w-md">
        <div className="mb-8 flex items-center gap-3">
          <LogoMark />
          <Wordmark />
        </div>

        <div className="rounded-panel border border-border bg-surface p-6 shadow-soft sm:p-8">
          <p className="font-display text-[3.25rem] font-bold leading-none tracking-[-0.04em] text-accent-strong">
            404
          </p>
          <h1 className="mt-4 font-display text-[1.5rem] font-bold leading-tight tracking-[-0.02em] text-heading sm:text-[1.75rem]">
            Halaman tidak ditemukan
          </h1>
          <p className="mt-3 text-body leading-relaxed text-muted">
            Alamat ini tidak ada di Smart Study Hub. Periksa kembali tautannya, atau
            kembali ke ruang kerja sekolah Anda.
          </p>

          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Link href="/" className={buttonClass("primary", "md", "w-full sm:w-auto")}>
              Buka ruang kerja
            </Link>
            <Link href="/login" className={buttonClass("secondary", "md", "w-full sm:w-auto")}>
              Halaman masuk
            </Link>
          </div>
        </div>

        <p className="mt-6 text-meta text-muted">
          Smart Study Hub · Ruang kerja sekolah
        </p>
      </section>
    </main>
  );
}
