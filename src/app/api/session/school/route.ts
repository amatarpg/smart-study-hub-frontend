import { NextResponse } from "next/server";
import { BackendUnavailable, callBackend } from "@/lib/server/backend";
import { COOKIE, sameOrigin, setSchoolCookie } from "@/lib/server/session";
import type { School } from "@/lib/types";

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
  if (!token) {
    return NextResponse.json({ error: { message: "Sesi tidak ditemukan" } }, { status: 401 });
  }

  let body: { schoolId?: unknown };
  try {
    body = (await request.json()) as { schoolId?: unknown };
  } catch {
    return NextResponse.json({ error: { message: "Format permintaan tidak valid" } }, { status: 400 });
  }
  if (typeof body.schoolId !== "string") {
    return NextResponse.json({ error: { message: "Sekolah tidak valid" } }, { status: 400 });
  }

  try {
    const result = await callBackend("schools?limit=100", { token: decodeURIComponent(token) });
    if (result.status !== 200) {
      return NextResponse.json({ error: { message: "Sekolah tidak dapat dimuat" } }, { status: 502 });
    }
    const schools = result.data as School[];
    if (!schools.some((school) => school.id === body.schoolId)) {
      return NextResponse.json({ error: { message: "Anda bukan anggota sekolah tersebut" } }, { status: 403 });
    }
    const response = NextResponse.json({ ok: true });
    setSchoolCookie(response, request, body.schoolId);
    return response;
  } catch (error) {
    if (error instanceof BackendUnavailable) {
      return NextResponse.json({ error: { message: "Layanan akademik tidak dapat dijangkau" } }, { status: 503 });
    }
    return NextResponse.json({ error: { message: "Gagal mengganti sekolah" } }, { status: 500 });
  }
}
