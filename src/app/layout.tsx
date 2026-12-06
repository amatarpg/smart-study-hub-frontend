import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: {
    default: "Smart Study Hub",
    template: "%s · Smart Study Hub",
  },
  description:
    "Ruang kerja harian sekolah: tahun ajaran, katalog akademik, ujian, dan nilai dalam satu tempat.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B1220",
};

const themeScript = `try{var t=localStorage.getItem('ssh-theme');if(t==='dark'||t==='light'){document.documentElement.dataset.theme=t;}}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh antialiased" suppressHydrationWarning>
        <nav aria-label="Lompatan navigasi">
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-control focus:bg-surface focus:px-4 focus:py-2 focus:text-label focus:font-semibold focus:text-text focus:shadow-float"
          >
            Lewati ke konten utama
          </a>
        </nav>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
