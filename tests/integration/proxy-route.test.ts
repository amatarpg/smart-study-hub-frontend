import { NextRequest } from "next/server";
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

import { DELETE, GET, POST } from "@/app/api/proxy/[...path]/route";
import { callBackend, refreshTokens } from "@/lib/server/backend";
import { COOKIE } from "@/lib/server/session";

const call = vi.mocked(callBackend);
const refresh = vi.mocked(refreshTokens);

function res(status: number, data: unknown = null, text = data === null ? "" : JSON.stringify(data)) {
  return { status, data, text, contentType: "application/json" };
}

const context = (path: string[]) => ({ params: Promise.resolve({ path }) });

interface Options {
  cookie?: string;
  origin?: string;
  query?: string;
  body?: string;
  headers?: Record<string, string>;
}

function request(method: string, opts: Options = {}) {
  const headers: Record<string, string> = { host: "app.test", ...opts.headers };
  if (opts.cookie) headers.cookie = opts.cookie;
  if (opts.origin) headers.origin = opts.origin;
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  return new NextRequest(`http://app.test/api/proxy/x${opts.query ?? ""}`, {
    method,
    headers,
    body: opts.body,
  });
}

const signedIn = `${COOKIE.access}=at; ${COOKIE.school}=school-1`;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("proxy allowlist", () => {
  it("rejects an empty path", async () => {
    const response = await GET(request("GET", { cookie: signedIn }), context([]));
    expect(response.status).toBe(400);
    expect(call).not.toHaveBeenCalled();
  });

  it("rejects roots outside the allowlist", async () => {
    for (const root of ["secrets", "admin", "health"]) {
      const response = await GET(request("GET", { cookie: signedIn }), context([root]));
      expect(response.status).toBe(403);
    }
    expect(call).not.toHaveBeenCalled();
  });

  it("rejects dot segments and unexpected characters", async () => {
    for (const path of [["schools", ".."], ["schools", "."], ["schools", "%2e%2e"], ["schools", "a b"]]) {
      const response = await GET(request("GET", { cookie: signedIn }), context(path));
      expect(response.status).toBe(400);
    }
    expect(call).not.toHaveBeenCalled();
  });

  it("rejects a traversal whose first segment is not an allowed root", async () => {
    const response = await GET(request("GET", { cookie: signedIn }), context(["..", "users"]));
    expect(response.status).toBe(403);
    expect(call).not.toHaveBeenCalled();
  });

  it("rejects a mutating cross-origin request before touching the backend", async () => {
    const response = await POST(
      request("POST", { cookie: signedIn, origin: "https://evil.test", body: "{}" }),
      context(["subjects"]),
    );
    expect(response.status).toBe(403);
    expect(call).not.toHaveBeenCalled();
  });

  it("requires a session", async () => {
    const response = await GET(request("GET"), context(["academic-years"]));
    expect(response.status).toBe(401);
    expect(call).not.toHaveBeenCalled();
  });
});

describe("proxy forwarding", () => {
  it("forwards path, query, token and school id, and forbids caching", async () => {
    call.mockResolvedValue(res(200, [{ id: "year-1" }]));
    const response = await GET(
      request("GET", { cookie: signedIn, query: "?limit=20" }),
      context(["academic-years"]),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.text()).resolves.toBe('[{"id":"year-1"}]');
    expect(call).toHaveBeenCalledWith("academic-years?limit=20", {
      method: "GET",
      token: "at",
      schoolId: "school-1",
      body: undefined,
      headers: {},
    });
  });

  it("forwards the Idempotency-Key header", async () => {
    call.mockResolvedValue(res(201, { id: "subject-1" }));
    await POST(
      request("POST", { cookie: signedIn, origin: "http://app.test", body: "{}", headers: { "idempotency-key": "key-1" } }),
      context(["subjects"]),
    );
    expect(call).toHaveBeenCalledWith("subjects", expect.objectContaining({ headers: { "Idempotency-Key": "key-1" } }));
  });

  it("passes a 204 through without a body", async () => {
    call.mockResolvedValue({ status: 204, data: null, text: "", contentType: null });
    const response = await DELETE(request("DELETE", { cookie: signedIn }), context(["subjects", "s-1"]));
    expect(response.status).toBe(204);
    await expect(response.text()).resolves.toBe("");
  });

  it("rejects bodies over one megabyte", async () => {
    const response = await POST(
      request("POST", { cookie: signedIn, origin: "http://app.test", body: "x".repeat(1_000_001) }),
      context(["subjects"]),
    );
    expect(response.status).toBe(413);
    expect(call).not.toHaveBeenCalled();
  });
});

describe("proxy session recovery", () => {
  it("rotates the tokens once on a 401 and retries with the new access token", async () => {
    call.mockImplementation(async (_path, options) => {
      const token = (options as { token?: string } | undefined)?.token;
      return token === "new" ? res(200, { ok: true }) : res(401);
    });
    refresh.mockResolvedValue({
      access_token: "new",
      refresh_token: "new-rt",
      token_type: "bearer",
      expires_in: 900,
    });

    const response = await GET(
      request("GET", { cookie: `${COOKIE.access}=old; ${COOKIE.refresh}=rt; ${COOKIE.school}=school-1` }),
      context(["schools", "current"]),
    );

    expect(response.status).toBe(200);
    expect(refresh).toHaveBeenCalledTimes(1);
    const cookies = response.headers.getSetCookie();
    expect(cookies.find((value) => value.startsWith(`${COOKIE.access}=`))).toContain("new");
  });

  it("clears the session when refresh fails", async () => {
    call.mockResolvedValue(res(401));
    refresh.mockResolvedValue(null);

    const response = await GET(
      request("GET", { cookie: `${COOKIE.access}=old; ${COOKIE.refresh}=rt` }),
      context(["schools"]),
    );

    expect(response.status).toBe(401);
    for (const name of [COOKIE.access, COOKIE.refresh, COOKIE.school]) {
      const cookie = response.headers.getSetCookie().find((value) => value.startsWith(`${name}=`)) ?? "";
      expect(cookie).toMatch(/Max-Age=0/i);
    }
  });
});

describe("proxy backend failures", () => {
  it("maps stopped and failing services to a 502", async () => {
    for (const status of [410, 502, 503, 504]) {
      call.mockResolvedValue(res(status));
      const response = await GET(request("GET", { cookie: signedIn }), context(["schools"]));
      expect(response.status).toBe(502);
    }
  });

  it("maps an unreachable backend to a 502", async () => {
    call.mockRejectedValue(new backend.BackendUnavailable("tidak dijangkau"));
    const response = await GET(request("GET", { cookie: signedIn }), context(["schools"]));
    expect(response.status).toBe(502);
  });
});
