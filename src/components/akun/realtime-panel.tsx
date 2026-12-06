"use client";

import { Check, Copy, Loader2, RadioTower, Wifi, WifiOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { api, errorMessage } from "@/lib/api";
import type { WsTicket } from "@/lib/types";

type Status = "idle" | "connecting" | "open" | "closed" | "failed";

const STATUS_LABEL: Record<Status, string> = {
  idle: "Belum terhubung",
  connecting: "Menghubungkan…",
  open: "Terhubung",
  closed: "Koneksi tertutup",
  failed: "Gagal terhubung",
};

const STATUS_TONE: Record<Status, "neutral" | "info" | "success" | "danger"> = {
  idle: "neutral",
  connecting: "info",
  open: "success",
  closed: "neutral",
  failed: "danger",
};

export function RealtimePanel() {
  const toast = useToast();
  const [status, setStatus] = useState<Status>("idle");
  const [ticket, setTicket] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [copied, setCopied] = useState(false);
  const [events, setEvents] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    return () => {
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (expiresAt === null) {
      setRemaining(0);
      return;
    }
    const tick = () => setRemaining(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  const connect = useCallback(async () => {
    socketRef.current?.close();
    socketRef.current = null;
    setStatus("connecting");
    setError(null);
    setEvents([]);
    setCopied(false);
    try {
      const issued = await api<WsTicket>("auth/ws-ticket", { method: "POST" });
      setTicket(issued.ticket);
      setExpiresAt(Date.now() + (issued.expires_in || 30) * 1000);

      const response = await fetch("/api/realtime/url", { cache: "no-store" });
      if (!response.ok) throw new Error("Alamat realtime tidak tersedia");
      const base = (await response.json()) as { url: string };
      const socket = new WebSocket(`${base.url}?ticket=${encodeURIComponent(issued.ticket)}`);
      socketRef.current = socket;
      socket.onopen = () => {
        setStatus("open");
        toast.success("Realtime tersambung", "Tiket sekali pakai diterima backend.");
      };
      socket.onmessage = (event) => {
        const text = typeof event.data === "string" ? event.data : "pesan biner";
        setEvents((current) => [`${new Date().toLocaleTimeString("id-ID")} · ${text}`, ...current].slice(0, 5));
      };
      socket.onerror = () => {
        setStatus("failed");
        setError("Koneksi WebSocket ditolak. Tiket kedaluwarsa atau origin tidak diizinkan backend.");
      };
      socket.onclose = () => {
        setStatus((current) => (current === "failed" ? "failed" : "closed"));
      };
    } catch (cause) {
      setStatus("failed");
      setError(errorMessage(cause));
      toast.error("Tiket realtime gagal dibuat", errorMessage(cause));
    }
  }, [toast]);

  const copyTicket = useCallback(async () => {
    if (!ticket) return;
    try {
      await navigator.clipboard.writeText(ticket);
      setCopied(true);
      toast.info("Tiket disalin", "Tiket berlaku 30 detik dan hanya bisa dipakai sekali.");
    } catch {
      toast.error("Tidak dapat menyalin", "Pilih teks tiketnya secara manual.");
    }
  }, [ticket, toast]);

  const disconnect = useCallback(() => {
    socketRef.current?.close();
    socketRef.current = null;
    setStatus("closed");
  }, []);

  return (
    <section className="card overflow-hidden">
      <div className="border-b px-5 py-4">
        <h2 className="text-h3 font-semibold">Koneksi realtime</h2>
        <p className="mt-1 text-label text-muted">
          Tiket WebSocket sekali pakai (30 detik) untuk menerima event akademik.
        </p>
      </div>
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {status === "open" ? (
              <Wifi className="size-4 text-success" aria-hidden />
            ) : status === "connecting" ? (
              <Loader2 className="size-4 animate-spin text-info" aria-hidden />
            ) : (
              <WifiOff className="size-4 text-muted" aria-hidden />
            )}
            <span className="text-label font-semibold">{STATUS_LABEL[status]}</span>
            <Badge tone={STATUS_TONE[status]}>{status === "open" ? "Live" : "Demo"}</Badge>
          </div>
          <div className="flex gap-2">
            {status === "open" || status === "connecting" ? (
              <Button size="sm" variant="secondary" onClick={disconnect}>
                Putuskan
              </Button>
            ) : null}
            <Button
              size="sm"
              loading={status === "connecting"}
              onClick={() => void connect()}
              icon={<RadioTower className="size-4" aria-hidden />}
            >
              Uji koneksi
            </Button>
          </div>
        </div>

        {ticket ? (
          <div className="rounded-panel border bg-surface-2/50 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-meta uppercase tracking-[0.06em] text-muted">Tiket</span>
              <span className="text-meta text-muted">
                {remaining > 0 ? `Berlaku ${remaining} detik lagi` : "Kedaluwarsa"}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <code className="min-w-0 flex-1 break-all font-mono text-meta select-all">{ticket}</code>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void copyTicket()}
                icon={copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
              >
                {copied ? "Tersalin" : "Salin"}
              </Button>
            </div>
          </div>
        ) : null}

        {events.length > 0 ? (
          <ul className="space-y-1.5">
            {events.map((event) => (
              <li key={event} className="break-words rounded-control border px-3 py-2 font-mono text-meta text-muted">
                {event}
              </li>
            ))}
          </ul>
        ) : null}

        {error ? <p className="text-meta text-danger">{error}</p> : null}

        <p className="text-meta text-muted">
          Backend mengirim event pada kanal <code>wss://…/api/v1/ws</code>; tiket hanya ditukar sekali lalu
          sesi divalidasi ulang, jadi tidak ada token yang tersimpan di peramban.
        </p>
      </div>
    </section>
  );
}
