export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;
  retryable: boolean;

  constructor(message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
    this.retryable = status === 0 || status === 502 || status === 503;
  }
}

const FIELD_MESSAGES: Record<string, string> = {
  "String should have at least 1 character": "Wajib diisi",
  "Field required": "Wajib diisi",
  "Input should be a valid email address": "Format email tidak valid",
  "Input should be a valid integer": "Harus berupa angka bulat",
  "Input should be a valid number": "Harus berupa angka",
  "Input should be a valid date": "Tanggal tidak valid",
  "Input should be a valid datetime": "Tanggal dan waktu tidak valid",
  "String should have at most 120 characters": "Maksimal 120 karakter",
  "String should have at most 200 characters": "Maksimal 200 karakter",
  "String should have at most 500 characters": "Maksimal 500 karakter",
};

function translate(message: string): string {
  return FIELD_MESSAGES[message] ?? message;
}

interface ErrorBody {
  detail?: unknown;
}

export function extractError(status: number, body: ErrorBody | null): ApiError {
  if (!body || body.detail === undefined) {
    return new ApiError(defaultMessage(status), status);
  }
  const detail = body.detail;
  if (typeof detail === "string") {
    return new ApiError(translate(detail), status);
  }
  if (Array.isArray(detail)) {
    const fields: Record<string, string> = {};
    let message = "Periksa kembali data yang Anda isi";
    for (const item of detail as { loc?: unknown[]; msg?: string }[]) {
      if (!item || typeof item.msg !== "string") continue;
      const key = Array.isArray(item.loc) ? String(item.loc[item.loc.length - 1]) : undefined;
      const text = translate(item.msg);
      if (key) fields[key] = text;
      else message = text;
    }
    return new ApiError(message, status, fields);
  }
  return new ApiError(defaultMessage(status), status);
}

function defaultMessage(status: number): string {
  if (status === 400) return "Data yang dikirim tidak valid";
  if (status === 401) return "Sesi berakhir. Masuk kembali.";
  if (status === 403) return "Anda tidak memiliki akses untuk tindakan ini";
  if (status === 404) return "Data tidak ditemukan";
  if (status === 409) return "Data sudah berubah. Muat ulang lalu coba lagi";
  if (status === 422) return "Periksa kembali data yang Anda isi";
  if (status === 429) return "Terlalu banyak permintaan. Tunggu sebentar.";
  if (status === 502 || status === 503) return "Layanan akademik sedang tidak dapat dijangkau";
  return "Terjadi kesalahan. Coba lagi.";
}

interface ApiInit {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export async function api<T>(path: string, init: ApiInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/proxy/${path.replace(/^\/+/, "")}`, {
      method: init.method ?? "GET",
      headers: {
        ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
        ...init.headers,
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: init.signal,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("Tidak dapat menghubungi server. Periksa koneksi Anda.", 0);
  }

  if (response.status === 401) {
    window.dispatchEvent(new Event("ssh:session-expired"));
  }

  if (response.status === 204 || response.status === 205) {
    return undefined as T;
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    throw extractError(response.status, data as ErrorBody | null);
  }
  return data as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof DOMException && error.name === "AbortError") return "";
  return "Terjadi kesalahan. Coba lagi.";
}
