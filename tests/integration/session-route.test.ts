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

import { GET } from "@/app/api/session/route";
import { callBackend, refreshTokens } from "@/lib/server/backend";
import { COOKIE } from "@/lib/server/session";

const call = vi.mocked(callBackend);
const refresh = vi.mocked(refreshTokens);

function res(status: number, data: unknown = null, text = data === null ? "" : JSON.stringify(data)) {
  return { status, data, text, contentType: "application/json" };
}

const user = { id: "user-1", email: "admin@demo.sshf", full_name: "Admin Demo", is_platform_admin: true };
const school = { id: "school-1", name: "SMA Demo SSHF", code: "DEMO", role: "admin" };
const otherSchool = { id: "school-2", name: "SMA Lain", code: "LAIN", role: "teacher" };
const capabilities = { can_manage_school: true, can_grade: false };

function sessionRequest(cookie?: string) {
  return new Request("http://app.test/api/session", {
    headers: cookie ? { cookie } : {},
  });
}

function setCookies(response: Response) {
  return response.headers.getSetCookie();
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/session", () => {
  it("returns 401 when no session cookie exists", async () => {
    const response = await GET(sessionRequest());
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: { message: "Sesi tidak ditemukan" },
    });
    expect(call).not.toHaveBeenCalled();
  });

  it("returns 401 instead of 500 when the cookie is malformed", async () => {
    const response = await GET(sessionRequest(`${COOKIE.access}=%E0%A4%A; ${COOKIE.refresh}=%E0%A4%A`));
    expect(response.status).toBe(401);
    expect(call).not.toHaveBeenCalled();
  });

  it("returns the session for a valid access token and forbids caching", async () => {
    call.mockImplementation(async (path) => {
      if (path === "users/me") return res(200, user);
      if (path === "schools?limit=100") return res(200, [school]);
      if (path === "schools/current") return res(200, { ...school, capabilities });
      return res(404);
    });

    const response = await GET(sessionRequest(`${COOKIE.access}=at`));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toMatchObject({
      user: { email: "admin@demo.sshf" },
      school: { id: "school-1" },
      capabilities,
    });
    expect(call).toHaveBeenCalledWith("schools/current", { token: "at", schoolId: "school-1" });
  });

  it("honours the school cookie", async () => {
    call.mockImplementation(async (path) => {
      if (path === "users/me") return res(200, user);
      if (path === "schools?limit=100") return res(200, [school, otherSchool]);
      if (path === "schools/current") return res(200, { ...otherSchool, capabilities });
      return res(404);
    });

    const response = await GET(
      sessionRequest(`${COOKIE.access}=at; ${COOKIE.school}=school-2`),
    );
    expect(response.status).toBe(200);
    expect(call).toHaveBeenCalledWith("schools/current", { token: "at", schoolId: "school-2" });
    await expect(response.json()).resolves.toMatchObject({ school: { id: "school-2" } });
  });

  it("rotates an expired access token with the refresh token", async () => {
    call.mockImplementation(async (path, options) => {
      const token = (options as { token?: string } | undefined)?.token;
      if (path === "users/me") return token === "new" ? res(200, user) : res(401);
      if (path === "schools?limit=100") return token === "new" ? res(200, [school]) : res(401);
      if (path === "schools/current") return res(200, { ...school, capabilities });
      return res(404);
    });
    refresh.mockResolvedValue({
      access_token: "new",
      refresh_token: "new-rt",
      token_type: "bearer",
      expires_in: 900,
    });

    const response = await GET(sessionRequest(`${COOKIE.access}=old; ${COOKIE.refresh}=rt`));
    expect(response.status).toBe(200);
    expect(refresh).toHaveBeenCalledWith("rt");
    const cookies = setCookies(response);
    expect(cookies.find((value) => value.startsWith(`${COOKIE.access}=`))).toContain("new");
    expect(cookies.find((value) => value.startsWith(`${COOKIE.refresh}=`))).toContain("new-rt");
  });

  it("clears cookies when the refresh token is rejected", async () => {
    call.mockResolvedValue(res(401));
    refresh.mockResolvedValue(null);

    const response = await GET(sessionRequest(`${COOKIE.access}=old; ${COOKIE.refresh}=rt`));
    expect(response.status).toBe(401);
    for (const name of [COOKIE.access, COOKIE.refresh, COOKIE.school]) {
      const cookie = setCookies(response).find((value) => value.startsWith(`${name}=`)) ?? "";
      expect(cookie).toMatch(/Max-Age=0/i);
    }
  });

  it("returns 403 when the account has no school", async () => {
    call.mockImplementation(async (path) =>
      path === "users/me" ? res(200, user) : res(200, []),
    );
    const response = await GET(sessionRequest(`${COOKIE.access}=at`));
    expect(response.status).toBe(403);
  });

  it("returns 502 when the selected school cannot be loaded", async () => {
    call.mockImplementation(async (path) => {
      if (path === "users/me") return res(200, user);
      if (path === "schools?limit=100") return res(200, [school]);
      return res(404);
    });
    const response = await GET(sessionRequest(`${COOKIE.access}=at`));
    expect(response.status).toBe(502);
  });

  it("returns 503 when the backend fails unexpectedly", async () => {
    call.mockImplementation(async (path) => (path === "users/me" ? res(500) : res(500)));
    const response = await GET(sessionRequest(`${COOKIE.access}=at`));
    expect(response.status).toBe(503);
  });
});
