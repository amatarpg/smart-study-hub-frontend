import "server-only";
import type { NextResponse } from "next/server";
import type { Tokens } from "./backend";

export const COOKIE = {
  access: "ssh_at",
  refresh: "ssh_rt",
  school: "ssh_school",
} as const;

const REFRESH_MAX_AGE = 60 * 60 * 24 * 7;

function secureRequest(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  return new URL(request.url).protocol === "https:";
}

export function applySessionCookies(
  response: NextResponse,
  request: Request,
  tokens: Tokens,
  schoolId?: string,
) {
  const secure = secureRequest(request);
  const base = { httpOnly: true, sameSite: "lax" as const, path: "/", secure };
  const accessMaxAge = Math.max(60, Math.min(tokens.expires_in || 900, 60 * 60 * 24));
  response.cookies.set(COOKIE.access, tokens.access_token, { ...base, maxAge: accessMaxAge });
  response.cookies.set(COOKIE.refresh, tokens.refresh_token, { ...base, maxAge: REFRESH_MAX_AGE });
  if (schoolId) {
    response.cookies.set(COOKIE.school, schoolId, {
      ...base,
      httpOnly: false,
      maxAge: REFRESH_MAX_AGE,
    });
  }
}

export function setSchoolCookie(response: NextResponse, request: Request, schoolId: string) {
  const secure = secureRequest(request);
  response.cookies.set(COOKIE.school, schoolId, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    secure,
    maxAge: REFRESH_MAX_AGE,
  });
}

export function clearSessionCookies(response: NextResponse, request: Request) {
  const secure = secureRequest(request);
  const base = { httpOnly: true, sameSite: "lax" as const, path: "/", secure, maxAge: 0 };
  response.cookies.set(COOKIE.access, "", base);
  response.cookies.set(COOKIE.refresh, "", base);
  response.cookies.set(COOKIE.school, "", { ...base, httpOnly: false });
}

export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  if (process.env.NODE_ENV === "development") return true;
  const host = request.headers.get("host");
  try {
    const url = new URL(origin);
    const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const protocol = forwarded ? `${forwarded}:` : new URL(request.url).protocol;
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const hostMatches = url.host === host || (Boolean(forwardedHost) && url.host === forwardedHost);
    return hostMatches && url.protocol === protocol;
  } catch {
    return false;
  }
}
