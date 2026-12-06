import { NextResponse } from "next/server";
import { callBackend } from "@/lib/server/backend";
import { COOKIE, clearSessionCookies, sameOrigin } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: { message: "Permintaan ditolak" } }, { status: 403 });
  }

  const cookie = request.headers.get("cookie") ?? "";
  const token = cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE.access}=`))
    ?.slice(COOKIE.access.length + 1);

  if (token) {
    try {
      await callBackend("auth/logout", { method: "POST", token: decodeURIComponent(token) });
    } catch {
      // The local session is cleared even when the backend is unreachable.
    }
  }

  const response = NextResponse.json({ ok: true });
  clearSessionCookies(response, request);
  return response;
}
