import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it } from "vitest";
import { middleware } from "@/middleware";
import {
  COOKIE,
  applySessionCookies,
  clearSessionCookies,
  sameOrigin,
} from "@/lib/server/session";

const tokens = { access_token: "at", refresh_token: "rt", token_type: "bearer", expires_in: 900 };

function request(url = "http://app.test/api", headers: Record<string, string> = {}) {
  return new Request(url, { headers: { host: new URL(url).host, ...headers } });
}

function cookies(response: NextResponse) {
  return response.headers.getSetCookie();
}

function cookie(response: NextResponse, name: string) {
  return cookies(response).find((value) => value.startsWith(`${name}=`)) ?? "";
}

describe("sameOrigin", () => {
  it("allows requests without an Origin header", () => {
    expect(sameOrigin(request())).toBe(true);
  });

  it("allows a matching origin", () => {
    expect(sameOrigin(request("https://app.test/x", { origin: "https://app.test" }))).toBe(true);
  });

  it("rejects a different host, port, scheme or opaque origin", () => {
    expect(sameOrigin(request("https://app.test/x", { origin: "https://evil.test" }))).toBe(false);
    expect(sameOrigin(request("https://app.test/x", { origin: "https://app.test:8443" }))).toBe(false);
    expect(sameOrigin(request("https://app.test/x", { origin: "http://app.test" }))).toBe(false);
    expect(sameOrigin(request("https://app.test/x", { origin: "null" }))).toBe(false);
  });
});

describe("session cookies", () => {
  it("stores tokens httpOnly and the school id client-readable", () => {
    const response = NextResponse.json({});
    applySessionCookies(response, request(), tokens, "school-1");

    for (const name of [COOKIE.access, COOKIE.refresh]) {
      const value = cookie(response, name);
      expect(value).toMatch(/HttpOnly/i);
      expect(value).toMatch(/SameSite=lax/i);
      expect(value).toMatch(/Path=\//);
      expect(value).not.toMatch(/Secure/i);
    }
    expect(cookie(response, COOKIE.school)).not.toMatch(/HttpOnly/i);
    expect(cookie(response, COOKIE.school)).toContain("school-1");
  });

  it("adds Secure under https and behind a forwarded https proxy", () => {
    const direct = NextResponse.json({});
    applySessionCookies(direct, request("https://app.test/api"), tokens);
    expect(cookie(direct, COOKIE.access)).toMatch(/Secure/i);

    const proxied = NextResponse.json({});
    applySessionCookies(proxied, request("http://app.test/api", { "x-forwarded-proto": "https" }), tokens);
    expect(cookie(proxied, COOKIE.access)).toMatch(/Secure/i);
  });

  it("clamps access max-age between one minute and one day", () => {
    const short = NextResponse.json({});
    applySessionCookies(short, request(), { ...tokens, expires_in: 30 });
    expect(cookie(short, COOKIE.access)).toMatch(/Max-Age=60/i);

    const long = NextResponse.json({});
    applySessionCookies(long, request(), { ...tokens, expires_in: 999_999 });
    expect(cookie(long, COOKIE.access)).toMatch(/Max-Age=86400/i);
  });

  it("clears every session cookie on logout", () => {
    const response = NextResponse.json({});
    clearSessionCookies(response, request());
    for (const name of [COOKIE.access, COOKIE.refresh, COOKIE.school]) {
      expect(cookie(response, name)).toMatch(/Max-Age=0/i);
    }
  });
});

function navigation(pathname: string, cookieHeader?: string) {
  return new NextRequest(new URL(pathname, "http://app.test"), {
    headers: cookieHeader ? { cookie: cookieHeader } : {},
  });
}

describe("middleware routing", () => {
  it("lets an unknown path reach the 404 page instead of the login screen", () => {
    const response = middleware(navigation("/zzz-tidak-ada"));
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("still guards a known app page for a signed-out visitor", () => {
    const response = middleware(navigation("/katalog"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://app.test/login?next=%2Fkatalog");
  });

  it("guards nested app pages and keeps the requested path", () => {
    const response = middleware(navigation("/ujian/kerjakan"));
    expect(response.headers.get("location")).toBe("http://app.test/login?next=%2Fujian%2Fkerjakan");
  });

  it("sends the root to the login screen without a next parameter", () => {
    const response = middleware(navigation("/"));
    expect(response.headers.get("location")).toBe("http://app.test/login");
  });

  it("keeps a signed-in visitor out of the login screen", () => {
    const response = middleware(navigation("/login", `${COOKIE.access}=token`));
    expect(response.headers.get("location")).toBe("http://app.test/");
  });

  it("serves an unknown path for a signed-in visitor as well", () => {
    const response = middleware(navigation("/zzz-tidak-ada", `${COOKIE.access}=token`));
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("guards the report and user management pages for a signed-out visitor", () => {
    for (const pathname of ["/laporan", "/pengguna"]) {
      const response = middleware(navigation(pathname));
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(`http://app.test/login?next=${encodeURIComponent(pathname)}`);
    }
  });
});
