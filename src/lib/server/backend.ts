import "server-only";
import { ProxyAgent, fetch as undiciFetch } from "undici";

/**
 * Every backend route lives under /api/v1. A base URL without that prefix
 * answers 404 for each call, which used to surface as "wrong password" on
 * login, so the prefix is added here instead of trusting the environment.
 */
export function normalizeApiUrl(raw: string): string {
  const base = raw.trim().replace(/\/+$/, "");
  if (!base) return "";
  return /\/api\/v\d+$/i.test(base) ? base : `${base}/api/v1`;
}

export const API_URL = normalizeApiUrl(process.env.STUDYHUB_API_URL ?? "");

export class BackendUnavailable extends Error {}

export interface BackendResponse {
  status: number;
  data: unknown;
  text: string;
  contentType: string | null;
}

interface CallOptions {
  method?: string;
  token?: string;
  schoolId?: string;
  body?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

let proxyReady = false;
let proxyAgent: ProxyAgent | undefined;

function isBypassed(hostname: string): boolean {
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") return true;
  const list = (process.env.NO_PROXY ?? process.env.no_proxy ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  const host = hostname.toLowerCase();
  return list.some((entry) => {
    if (entry === "*") return true;
    const suffix = entry.replace(/^\./, "");
    return host === suffix || host.endsWith(`.${suffix}`);
  });
}

function getDispatcher(): ProxyAgent | undefined {
  if (proxyReady) return proxyAgent;
  proxyReady = true;
  const proxy = process.env.HTTPS_PROXY ?? process.env.https_proxy ?? process.env.HTTP_PROXY ?? process.env.http_proxy;
  if (!proxy || !API_URL) return undefined;
  try {
    if (isBypassed(new URL(API_URL).hostname)) return undefined;
    proxyAgent = new ProxyAgent(proxy);
  } catch {
    proxyAgent = undefined;
  }
  return proxyAgent;
}

export async function callBackend(path: string, options: CallOptions = {}): Promise<BackendResponse> {
  if (!API_URL) throw new BackendUnavailable("STUDYHUB_API_URL belum diatur");

  const url = `${API_URL}/${path.replace(/^\/+/, "")}`;
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...options.headers,
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.schoolId) headers["X-School-ID"] = options.schoolId;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  const method = options.method ?? "GET";
  const retryable = method === "GET" || path.startsWith("auth/");
  const dispatcher = getDispatcher();
  let response: Awaited<ReturnType<typeof undiciFetch>> | null = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      response = await undiciFetch(url, {
        method,
        headers,
        body: options.body,
        signal: AbortSignal.timeout(options.timeoutMs ?? 20000),
        dispatcher,
      });
      break;
    } catch (error) {
      if (!retryable || attempt === 2) {
        console.error("[backend] unreachable", error instanceof Error ? error.message : "unknown");
        throw new BackendUnavailable("Layanan akademik tidak dapat dijangkau");
      }
      await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
    }
  }
  if (!response) throw new BackendUnavailable("Layanan akademik tidak dapat dijangkau");

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  return {
    status: response.status,
    data,
    text,
    contentType: response.headers.get("content-type"),
  };
}

export interface Tokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

const refreshLocks = new Map<string, Promise<Tokens | null>>();

async function requestRefresh(refreshToken: string): Promise<Tokens | null> {
  const result = await callBackend("auth/refresh", {
    method: "POST",
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  if (result.status === 200 && result.data && typeof result.data === "object") {
    return result.data as Tokens;
  }
  if (result.status === 401 || result.status === 422 || result.status === 400) {
    return null;
  }
  throw new BackendUnavailable(`Refresh gagal (${result.status})`);
}

/**
 * Rotates the refresh token. The backend revokes a session on refresh-token
 * reuse, so concurrent requests for the same token share one rotation.
 */
export function refreshTokens(refreshToken: string): Promise<Tokens | null> {
  const existing = refreshLocks.get(refreshToken);
  if (existing) return existing;
  const pending = requestRefresh(refreshToken).finally(() => {
    refreshLocks.delete(refreshToken);
  });
  refreshLocks.set(refreshToken, pending);
  return pending;
}

export function backendDetail(data: unknown, status: number): string {
  if (data && typeof data === "object") {
    const detail = (data as { detail?: unknown }).detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as { msg?: string; loc?: unknown[] };
      if (first?.msg) return first.msg;
    }
  }
  if (status === 401) return "Email atau kata sandi tidak cocok";
  if (status === 403) return "Anda tidak memiliki akses untuk tindakan ini";
  if (status === 404) return "Data tidak ditemukan";
  if (status === 409) return "Data sudah berubah. Muat ulang lalu coba lagi";
  if (status === 429) return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi";
  return "Permintaan tidak dapat diproses";
}
