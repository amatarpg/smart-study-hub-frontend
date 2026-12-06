"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { SessionData } from "@/lib/types";

type Status = "loading" | "ready" | "error" | "expired";

interface SessionContextValue {
  session: SessionData | null;
  status: Status;
  error: string | null;
  reload: () => Promise<void>;
  switchSchool: (schoolId: string) => Promise<void>;
  logout: () => Promise<void>;
  switching: boolean;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionData | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);

  const reload = useCallback(async () => {
    setStatus((current) => (current === "ready" ? current : "loading"));
    setError(null);
    try {
      const response = await fetch("/api/session", { cache: "no-store" });
      const data = (await response.json().catch(() => null)) as
        | (SessionData & { error?: { message?: string } })
        | null;
      if (response.status === 401) {
        setSession(null);
        setStatus("expired");
        return;
      }
      if (!response.ok || !data || data.error) {
        setStatus("error");
        setError(data?.error?.message ?? "Sesi tidak dapat dimuat.");
        return;
      }
      setSession(data);
      setStatus("ready");
    } catch {
      setStatus("error");
      setError("Tidak dapat menghubungi server. Periksa koneksi lalu coba lagi.");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    const onExpired = () => setStatus("expired");
    window.addEventListener("ssh:session-expired", onExpired);
    return () => window.removeEventListener("ssh:session-expired", onExpired);
  }, []);

  const switchSchool = useCallback(async (schoolId: string) => {
    setSwitching(true);
    try {
      const response = await fetch("/api/session/school", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schoolId }),
      });
      if (response.ok) {
        window.location.assign("/");
        return;
      }
      setError("Sekolah tidak dapat diganti. Coba lagi.");
    } finally {
      setSwitching(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({ session, status, error, reload, switchSchool, logout, switching }),
    [session, status, error, reload, switchSchool, logout, switching],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession harus dipakai di dalam SessionProvider");
  return context;
}
