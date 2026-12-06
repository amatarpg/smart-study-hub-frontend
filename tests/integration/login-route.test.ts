import { beforeEach, describe, expect, it, vi } from "vitest";

const backend = vi.hoisted(() => {
  class BackendUnavailable extends Error {}
  return {
    BackendUnavailable,
    callBackend: vi.fn(),
    refreshTokens: vi.fn(),
    backendDetail: vi.fn(() => "detail"),
  };
});

vi.mock("@/lib/server/backend", () => ({ ...backend, API_URL: "http://backend.test/api/v1" }));

import { POST } from "@/app/api/auth/login/route";
import { callBackend } from "@/lib/server/backend";
import { COOKIE } from "@/lib/server/session";

const call = vi.mocked(callBackend);

function res(status: number, data: unknown = null, text = data === null ? "" : JSON.stringify(data)) {
  return { status, data, text, contentType: "application/json" };
}

const school = { id: "school-1", name: "SMA Demo SSHF", code: "DEMO" };
const tokens = { access_token: "at", refresh_token: "rt", token_type: "bearer", expires_in: 900 };

function loginRequest(body: string | object, opts: { origin?: string; url?: string } = {}) {
  const headers: Record<string, string> = { host: "app.test" };
  if (opts.origin) headers.origin = opts.origin;
  return new Request(opts.url ?? "http://app.test/api/auth/login", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/auth/login", () => {
  it("rejects a foreign or opaque origin before calling the backend", async () => {
    for (const origin of ["https://evil.test", "null", "https://app.test:8443"]) {
      const response = await POST(
        loginRequest({ email: "a@b.test", password: "x" }, { origin }),
      );
      expect(response.status).toBe(403);
    }
    expect(call).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON with a 400", async () => {
    const response = await POST(loginRequest("{not json"));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: { message: "Format permintaan tidak valid" },
    });
  });

  it("requires both email and password", async () => {
    const response = await POST(loginRequest({ email: "  ", password: "" }));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: { message: "Email dan kata sandi wajib diisi" },
    });
  });

  it("rejects overlong credentials", async () => {
    const response = await POST(loginRequest({ email: `${"a".repeat(321)}@b.test`, password: "x" }));
    expect(response.status).toBe(400);
  });

  it("normalises email and signs in, setting session cookies", async () => {
    call.mockImplementation(async (path) => {
      if (path === "auth/login") return res(200, tokens);
      if (path === "schools?limit=100") return res(200, [school]);
      return res(404);
    });

    const response = await POST(loginRequest({ email: "  Admin@Demo.SSHF ", password: "pw" }));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ ok: true, school });

    expect(call).toHaveBeenCalledWith("auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "admin@demo.sshf", password: "pw" }),
    });
    expect(call).toHaveBeenCalledWith("schools?limit=100", { token: "at" });

    const setCookie = response.headers.getSetCookie();
    const access = setCookie.find((value) => value.startsWith(`${COOKIE.access}=`)) ?? "";
    const schoolCookie = setCookie.find((value) => value.startsWith(`${COOKIE.school}=`)) ?? "";
    expect(access).toMatch(/HttpOnly/i);
    expect(access).toContain("at");
    expect(schoolCookie).not.toMatch(/HttpOnly/i);
    expect(schoolCookie).toContain("school-1");
  });

  it("maps wrong credentials to a 401", async () => {
    call.mockResolvedValue(res(401, { detail: "Invalid credentials" }));
    const response = await POST(loginRequest({ email: "a@b.test", password: "nope" }));
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: { message: "Email atau kata sandi tidak cocok" },
    });
  });

  it("does not report an unexpected upstream status as wrong credentials", async () => {
    for (const status of [400, 403, 404, 422]) {
      call.mockResolvedValue(res(status, { detail: "Not Found" }));
      const response = await POST(loginRequest({ email: "a@b.test", password: "pw" }));
      expect(response.status).toBe(502);
      await expect(response.json()).resolves.toEqual({
        error: {
          message:
            "Layanan akademik tidak dapat memproses permintaan masuk. Coba lagi atau hubungi admin sekolah.",
        },
      });
    }
  });

  it("maps rate limiting to a 429", async () => {
    call.mockResolvedValue(res(429));
    const response = await POST(loginRequest({ email: "a@b.test", password: "pw" }));
    expect(response.status).toBe(429);
  });

  it("maps a stopped or failing service to a 503", async () => {
    for (const status of [410, 500, 503]) {
      call.mockResolvedValue(res(status));
      const response = await POST(loginRequest({ email: "a@b.test", password: "pw" }));
      expect(response.status).toBe(503);
    }
  });

  it("maps an unreachable backend to a 503", async () => {
    call.mockRejectedValue(new backend.BackendUnavailable("tidak dijangkau"));
    const response = await POST(loginRequest({ email: "a@b.test", password: "pw" }));
    expect(response.status).toBe(503);
  });

  it("refuses accounts without a school", async () => {
    call.mockImplementation(async (path) =>
      path === "auth/login" ? res(200, tokens) : res(200, []),
    );
    const response = await POST(loginRequest({ email: "a@b.test", password: "pw" }));
    expect(response.status).toBe(403);
  });

  it("reports a school lookup failure as a 502", async () => {
    call.mockImplementation(async (path) =>
      path === "auth/login" ? res(200, tokens) : res(500),
    );
    const response = await POST(loginRequest({ email: "a@b.test", password: "pw" }));
    expect(response.status).toBe(502);
  });
});
